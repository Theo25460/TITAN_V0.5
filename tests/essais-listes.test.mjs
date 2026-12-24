// `pnpm test` et `pnpm run test:e2e` suivent une liste écrite à la main dans package.json. Un fichier oublié passe sur l'ordinateur de son
// auteur et ne tourne jamais sur GitHub : quatre fichiers du lot L2 l'ont été. Ce contrôle échoue dès qu'il en manque un.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
const racine = new URL("../", import.meta.url), { scripts } = JSON.parse(readFileSync(new URL("package.json", racine), "utf8"));
const listes = (script) => new Set(script.match(/tests\/[\w./-]+\.mjs/g));
const fichiers = (dossier, fin) => readdirSync(new URL(dossier, racine)).filter((f) => f.endsWith(fin)).map((f) => `${dossier}${f}`);

test("chaque essai unitaire est dans `pnpm test`", () => {
  assert.deepEqual(fichiers("tests/", ".test.mjs").filter((f) => !listes(scripts.test).has(f)), []);
});
test("chaque parcours est dans `pnpm run test:e2e`", () => {
  assert.deepEqual(fichiers("tests/e2e/", ".e2e.mjs").filter((f) => !listes(scripts["test:e2e"]).has(f)), []);
});
test("aucun essai listé n'a disparu", () => {
  const tous = new Set([...listes(scripts.test), ...listes(scripts["test:e2e"])]);
  assert.deepEqual([...tous].filter((f) => !existsSync(new URL(f, racine))), []);
});
