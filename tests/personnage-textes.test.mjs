// F23 : le personnage parle avec un seul catalogue, sur le site comme dans l'application, dans trois langues ; il ne presse et ne juge jamais.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";

const { PIECES, OBJETS } = createRequire(import.meta.url)("../js/core/personnage.js");
const RACINE = new URL("..", import.meta.url), langues = catalogue("personnage"), tous = (t) => (typeof t === "string" ? [t] : Object.values(t));

test("le site lit le français de l'application, sans copie faite à la main", () => {
  assert.equal(readFileSync(new URL(sortie("personnage"), RACINE), "utf8"), contenu(langues.fr, "personnage"), "lance « node tools/build-atlas-textes.mjs »");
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

test("chaque pièce, objet, aide et cape a son nom, et chaque texte demandé par le site existe", () => {
  const code = readFileSync(new URL("js/app/personnage.js", RACINE), "utf8");
  const voulues = [...PIECES.map((p) => `piece.${p.id}`), ...Object.keys(OBJETS).map((f) => `objet.${f}`), ...["aucune", "baton", "bequilles", "fauteuil", "lame"].map((a) => `aides.${a}`),
    ...["sarcelle", "garance", "ocre", "mousse"].map((c) => `capes.${c}`), ...[...code.matchAll(/\bT\("([\w.]+)"/g)].map((m) => m[1])];
  assert.ok(voulues.length > 45, `${voulues.length} textes lus`);
  for (const langue of ["fr", "en", "de"]) assert.deepEqual([...new Set(voulues)].filter((c) => !(`personnage.${c}` in langues[langue])), [], langue);
});

test("aucune phrase ne presse, ne reproche, ne vend, ni ne parle du corps", () => {
  const interdits = { fr: /\b(perdu|perds|perdre|expire|vite|dernière chance|dépêche|manqué|retard|poids|maigr|mince|silhouette fine|achète|acheter|crédit|calorie|record)\b/i, en: /\b(lost|lose|expires?|hurry|last chance|missed|late|weight|slim|buy|credits?|calories?)\b/i, de: /\b(verloren|verlier\w*|läuft ab|beeil\w*|letzte chance|verpasst|gewicht|schlank|kauf\w*|kalorien?)\b/i };
  for (const [langue, motif] of Object.entries(interdits)) for (const [cle, t] of Object.entries(langues[langue])) for (const x of tous(t)) assert.doesNotMatch(x, motif, `${langue} ${cle}`);
});
