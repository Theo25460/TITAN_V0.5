/* DES-09 et DES-10 dans le texte des outils ouverts depuis une page : Parcours, Planifier, Lieux, Import d'historique,
   Sortie GPS et Partager. Une feuille ne se mesure pas avec les pages (tests/e2e/regles-ecrans.e2e.mjs) : ici, on lit son texte. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const OUTILS = ["js/app/parcours.js", "js/app/planifier.js", "js/app/lieux.js", "js/app/migration.js", "js/app/sortie.js", "js/app/story.js",
  "js/app/shell.js", "js/core/gpx-view.js", "js/core/gps-session.js", "js/core/share-story.js"];
/** Le fichier sans ses commentaires : une ligne qui commence par //, *, ou un bloc /* … *\/. */
const sansNotes = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, (bloc) => bloc.replace(/[^\n]/g, "")).split("\n").map((l) => l.replace(/^\s*\/\/.*$/, "")).join("\n");
const texte = (fichier) => sansNotes(readFileSync(new URL(`../${fichier}`, import.meta.url), "utf8"));
/** Lire un « · » venu du serveur pour le retirer n'est pas l'écrire. */
const lu = (source) => source.replaceAll('.replaceAll(" · ", ', ".replaceAll(");
/** Les lignes fautives, avec leur numéro et l'endroit exact. */
const fautes = (source, motif) => source.split("\n").flatMap((l, i) => [...l.matchAll(motif)].map((m) => `l. ${i + 1} : ${l.slice(Math.max(0, m.index - 30), m.index + 30).trim()}`));
const POINT = / · |· <|> ·| {2}· {2}/g, ETIQUETTE = /asc-eyebrow|eyebrow: "(?:GPS|Journal|Planification|Sortie GPS)"/g;

for (const f of OUTILS) {
  test(`DES-10 : ${f} n'écrit plus de « · » entre deux informations`, () => assert.deepEqual(fautes(lu(texte(f)), POINT), []));
  test(`DES-09 : ${f} ne pose plus de petite étiquette au-dessus d'un titre`, () => assert.deepEqual(fautes(texte(f), ETIQUETTE), []));
}
test("la lecture voit une faute posée, et pas un commentaire", () => {
  assert.equal(fautes("const a = `Course · 5 km`;", POINT).length, 1);
  assert.equal(fautes('<p class="asc-eyebrow">GPS</p>', ETIQUETTE).length, 1);
  assert.equal(fautes(sansNotes("/* Course · 5 km */\n  // Course · 5 km"), POINT).length, 0);
});
