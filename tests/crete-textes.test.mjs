// F20 : la crête du plan parle avec un seul catalogue, sur le site comme dans l'application, dans trois langues. La hauteur est dite en séances,
// et aucune phrase ne reproche une semaine.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";
const RACINE = new URL("..", import.meta.url), langues = catalogue("crete"), tous = (t) => (typeof t === "string" ? [t] : Object.values(t));

test("le site lit le français de l'application, sans copie faite à la main", () => {
  assert.equal(readFileSync(new URL(sortie("crete"), RACINE), "utf8"), contenu(langues.fr, "crete"), "lance « node tools/build-atlas-textes.mjs »");
});

test("les trois langues ont les mêmes clés, les mêmes formes et les mêmes valeurs à remplir", () => {
  const trous = (t) => [...new Set(tous(t).flatMap((x) => x.match(/\{\w+\}/g) || []))].sort();
  for (const langue of ["en", "de"]) {
    assert.deepEqual(Object.keys(langues[langue]).sort(), Object.keys(langues.fr).sort(), langue);
    for (const [cle, t] of Object.entries(langues.fr)) {
      assert.equal(typeof langues[langue][cle], typeof t, `${langue} ${cle}`);
      assert.deepEqual(trous(langues[langue][cle]), trous(t), `${langue} ${cle}`);
    }
  }
});

test("chaque phrase que le calcul demande existe", () => {
  const code = readFileSync(new URL("js/core/crete-plan.js", RACINE), "utf8").split("/* ---------- Dire")[1], vue = readFileSync(new URL("js/app/crete-vue.js", RACINE), "utf8");
  const voulues = [...[...code.matchAll(/\["(\w+)", \{/g)].map((m) => m[1]), "allegeeComplete", "complete", "rien", "aucune", "semaine", "semaines", ...[...vue.matchAll(/\bT\("([\w.]+)"/g)].map((m) => m[1])];
  for (const cle of voulues) for (const langue of ["fr", "en", "de"]) assert.ok(`crete.${cle}` in langues[langue], `${langue} ${cle}`);
});

test("la légende dit que la hauteur compte des séances, pas des kilomètres", () => {
  assert.match(langues.fr["crete.legende"], /Plus il y a de séances, plus le sommet est haut/);
  assert.match(langues.en["crete.legende"], /The more sessions, the higher the peak/);
  assert.match(langues.de["crete.legende"], /Je mehr Einheiten, desto höher der Gipfel/);
});

test("aucune phrase ne reproche, ne presse, ni ne parle du corps", () => {
  const interdits = { fr: /\b(perdu|raté|manqué|manquante?|retard|rattrap|vite|échou|dommage|poids|record)/i, en: /\b(lost|missed|failed|late|behind|catch up|hurry|weight|record)/i, de: /(verloren|verpasst|versäumt|gescheitert|spät|nachholen|schnell|gewicht|rekord)/i };
  for (const [langue, motif] of Object.entries(interdits)) for (const [cle, t] of Object.entries(langues[langue])) for (const x of tous(t)) assert.doesNotMatch(x, motif, `${langue} ${cle}`);
});
