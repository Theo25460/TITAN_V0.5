// F11 : la semaine des amis (js/core/semaine-amis.js). Qui a bougé, jamais qui a bougé le plus ; un seul objectif commun dans un petit groupe.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { test } from "node:test";
const S = createRequire(import.meta.url)("../js/core/semaine-amis.js");
const ami = (name, week_days, plus = {}) => ({ id: name, name, week_days, last_active: null, ...plus });

test("seuls les amis qui partagent leur semaine et ont bougé apparaissent, par ordre alphabétique", () => {
  const amis = [ami("Zoé", 7), ami("élise", 1), ami("Bruno", 0), ami("Chloé", null), ami("Farid", undefined), ami("Émile", 3), ami("Adam", 2)];
  assert.deepEqual(S.bouge(amis).map((a) => a.name), ["Adam", "élise", "Émile", "Zoé"]);
  assert.deepEqual(amis.map((a) => a.name)[0], "Zoé", "la liste reçue ne change pas");
  assert.deepEqual(S.bouge(null), []);
});
test("le nombre de jours ne change jamais l'ordre", () => {
  const noms = ["Ana", "Ben", "Cléo"];
  for (const jours of [[1, 2, 3], [3, 2, 1], [7, 1, 7]]) assert.deepEqual(S.bouge(noms.map((n, i) => ami(n, jours[i]))).map((a) => a.name), noms);
});
test("deux amis du même prénom se distinguent par une initiale", () => {
  const n = S.courts([ami("Lina Moreau", 1), ami("Lina Petit", 1), ami("Noé Roux", 1), ami("Lina", 1), ami("  ", 1)]);
  assert.deepEqual(["Lina Moreau", "Lina Petit", "Noé Roux", "Lina", "  "].map((x) => n.get(x)), ["Lina M.", "Lina P.", "Noé", "Lina", ""]);
});
test("les encouragements reçus : deux prénoms, puis un nombre", () => {
  const p = (...noms) => noms.map((name) => ({ id: name, name }));
  assert.deepEqual(S.recus(p("Noé Petit", "Lina Moreau")), { noms: ["Lina", "Noé"], autres: 0 });
  assert.deepEqual(S.recus(p("Noé", "Lina", "Ada", "Zoé")), { noms: ["Ada", "Lina"], autres: 2 });
  assert.deepEqual(S.recus(undefined), { noms: [], autres: 0 });
});
test("petit groupe : un seul objectif commun, celui qui réunit le plus de monde", () => {
  const k = (id, membres, dedans = false, ouvert = true) => ({ id, membres, dedans, ouvert });
  const ids = (l) => S.communs(l).map((x) => x.id);
  assert.deepEqual(ids([k("a", 4), k("b", 11), k("c", 2)]), ["b"]);
  assert.deepEqual(ids([k("a", 4), k("b", 4)]), ["a"], "à égalité, le premier");
  assert.deepEqual(ids([k("a", 40, false, false), k("b", 3)]), ["b"], "un objectif fini ne prend pas la place");
  assert.deepEqual(ids([k("a", 4, true), k("b", 11), k("c", 2)]), ["a"], "celui où je suis passe d'abord");
  assert.deepEqual(ids([k("a", 4, true), k("b", 11), k("c", 2, true)]), ["a", "c"], "rien de ce que j'ai rejoint ne se cache");
  assert.deepEqual(ids([k("a", 12), k("b", 49), k("c", 50)]), ["a", "b", "c"], "dès 50 personnes, rien ne change");
  assert.deepEqual(ids([k("a", 900, false, false), k("b", 3), k("c", 5)]), ["c"], "seul un objectif ouvert compte");
  assert.deepEqual(ids([]), []);
});
test("le site ne dit ni rang, ni nombre de jours, ni absence dans ce bloc", () => {
  const textes = readFileSync(new URL("../js/textes/fr.js", import.meta.url), "utf8"), bloc = textes.match(/semaineAmis: \{[\s\S]*?\n {6}\},/)?.[0] || "";
  assert.ok(bloc);
  // La seule phrase qui nomme les jours parle de ma semaine : ce que je montre en ouvrant le réglage.
  const montrer = 'montrerQuoi: "Ils verront ton niveau et tes jours actifs de la semaine."';
  assert.ok(bloc.includes(montrer));
  assert.doesNotMatch(bloc.replace(montrer, ""), /classement|premier|dernier|rang\b|jours|inactif|rien fait|n’a pas|repos/i);
});
