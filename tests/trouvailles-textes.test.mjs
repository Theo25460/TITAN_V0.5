// F25 : chaque trouvaille, condition, page, geste et compagnon a son texte, sur le site comme dans l'application. Aucun ne presse, ne vend ni ne reproche.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";

const require = createRequire(import.meta.url), C = require("../js/core/trouvailles.js"), K = require("../js/core/compagnon.js"), langues = catalogue("trouvailles"), RACINE = new URL("..", import.meta.url);
const LANGUES = ["fr", "en", "de"], ids = C.PAGES.flatMap((p) => p.trouvailles.map((t) => t.id)), qui = ["renard", ...K.AUTRES.map((a) => a.id)];

test("le site lit le français de l'application, sans copie faite à la main", () => {
  assert.equal(readFileSync(new URL(sortie("trouvailles"), RACINE), "utf8"), contenu(langues.fr, "trouvailles"), "lance « node tools/build-atlas-textes.mjs »");
});

test("chaque trouvaille, page, condition, âge, geste et compagnon a son texte dans les trois langues, sans texte en trop", () => {
  const voulues = [
    ...ids.flatMap((id) => [`${id}.nom`, `${id}.mot`]), ...C.PAGES.map((p) => `milieu.${p.id}`), ...C.CONDITIONS.map((c) => `condition.${c}`), ...K.AGES.map((a) => `age.${a.id}`),
    ...K.GESTES.map((g) => `geste.${g.id}`), ...qui.flatMap((q) => [`qui.${q}`, `une.${q}`]),
  ].map((c) => `trouvailles.${c}`);
  for (const l of LANGUES) assert.deepEqual(voulues.filter((c) => !(c in langues[l])), [], l);
  assert.deepEqual(Object.keys(langues.fr).filter((c) => /^trouvailles\.((milieu|condition|age|geste|qui|une)\.|.+\.(nom|mot)$)/.test(c) && !voulues.includes(c)), []);
  for (const l of ["en", "de"]) assert.deepEqual(Object.keys(langues[l]).sort(), Object.keys(langues.fr).sort(), l);
});

test("aucun nom deux fois ; un nom tient sous son image, un mot en deux phrases courtes", () => {
  for (const l of LANGUES) {
    const noms = ids.map((id) => langues[l][`trouvailles.${id}.nom`]);
    assert.equal(new Set(noms).size, 80, l);
    for (const n of noms) assert.ok(n.length <= 26, `${l} : ${n}`);
    for (const id of ids) {
      const t = langues[l][`trouvailles.${id}.mot`];
      assert.ok(t.split(/(?<=[.!?])\s+/).length <= 2 && t.split(/\s+/).length <= 14 && t.length <= 72, `${l} ${id} : ${t}`);
    }
  }
});

test("le site et l'application disent les mêmes variables", () => {
  const vars = (t) => [...new Set((typeof t === "string" ? t : Object.values(t).join()).match(/\{\w+\}/g) || [])].sort();
  for (const l of ["en", "de"]) for (const [c, t] of Object.entries(langues.fr)) assert.deepEqual(vars(langues[l][c]), vars(t), `${l} ${c}`);
});

test("aucun texte ne presse, ne vend, ne reproche une absence, ni ne donne faim ou peine au compagnon", () => {
  for (const l of LANGUES) for (const [c, t] of Object.entries(langues[l])) for (const x of typeof t === "string" ? [t] : Object.values(t)) {
    assert.doesNotMatch(x, /acheter|payer|chance de|rare|légendaire|vite|dépêche|dernière chance|buy|legendary|hurry|last chance|kaufen|legendär|beeil/i, `${l} ${c}`);
    if (/compagnon|geste|attente|incomplet/.test(c)) assert.doesNotMatch(x, /faim|triste|malade|seul|froid|peur|manqu|longtemps|hungry|sad|sick|lonely|cold|afraid|miss|hungrig|traurig|krank|einsam|kalt|Angst|vermiss/i, `${l} ${c}`);
  }
});
