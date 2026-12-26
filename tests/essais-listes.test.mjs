// `pnpm test` et `pnpm run test:e2e` trouvent les essais dans les dossiers (tools/run-tests.mjs). Un essai oublié passe sur l'ordinateur de son
// auteur et ne tourne jamais sur GitHub : quatre fichiers du lot L2 l'ont été. Ce contrôle relit les dossiers sans passer par l'outil.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fichiersDe } from "../tools/run-tests.mjs";
const racine = new URL("../", import.meta.url), { scripts } = JSON.parse(readFileSync(new URL("package.json", racine), "utf8"));
const fichiers = (dossier, fin) => readdirSync(new URL(dossier, racine)).filter((f) => f.endsWith(fin)).map((f) => `${dossier}${f}`).sort();

test("chaque essai unitaire est dans `pnpm test`", () => {
  assert.match(scripts.test, / && node tools\/run-tests\.mjs unitaires$/);
  assert.deepEqual(fichiersDe("unitaires"), fichiers("tests/", ".test.mjs"));
});
test("chaque parcours est dans `pnpm run test:e2e`", () => {
  assert.match(scripts["test:e2e"], / && node tools\/run-tests\.mjs parcours$/);
  assert.deepEqual(fichiersDe("parcours"), fichiers("tests/e2e/", ".e2e.mjs"));
});
test("aucun essai listé n'a disparu", () => {
  assert.deepEqual([...fichiersDe("unitaires"), ...fichiersDe("parcours")].filter((f) => !existsSync(new URL(f, racine))), []);
});
test("package.json ne nomme aucun essai : en ajouter un ne le modifie plus", () => {
  assert.deepEqual(Object.values(scripts).flatMap((s) => s.match(/tests\/[\w./-]+\.mjs/g) ?? []), []);
});
