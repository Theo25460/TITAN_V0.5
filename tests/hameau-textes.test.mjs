// F24 : chaque état, habitant, geste et décor du hameau a son texte, sur le site comme dans l'application, et aucun ne reproche ni ne compte.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";

const H = createRequire(import.meta.url)("../js/core/hameau.js"), langues = catalogue("hameau"), RACINE = new URL("..", import.meta.url);
/** Les habitants dont la voix est écrite : les trois premiers, montrés à Théo avant les autres. */
const ECRITS = H.HABITANTS.map((h) => h.id).filter((id) => `hameau.habitant.${id}.nom` in langues.fr);
const PAROLES = ["nom", "role", "arrivee", "sienne", "seance", "retour", "calme", "scene", "choix", "suite"];

test("le site lit le français de l'application, sans copie faite à la main", () => {
  assert.equal(readFileSync(new URL(sortie("hameau"), RACINE), "utf8"), contenu(langues.fr, "hameau"), "lance « node tools/build-atlas-textes.mjs »");
});

test("chaque état, saison, heure, geste, place, décor et habitant a son texte dans les trois langues, sans texte en trop", () => {
  const voulues = [
    ...H.STADES.map((s) => `etat.${s.id}`), ...H.STADES.slice(1).map((s) => `suite.${s.id}`), ...H.SAISONS.map((s) => `saison.${s}`), ...H.MOMENTS.map((m) => `moment.${m}`),
    ...H.GESTES.map((g) => `geste.${g.id}`), ...H.PLACES.map((p) => `place.${p.id}`), ...H.DECORS.map((d) => `decor.${d.id}`), ...ECRITS.flatMap((id) => PAROLES.map((p) => `habitant.${id}.${p}`)),
  ].map((c) => `hameau.${c}`);
  for (const l of ["fr", "en", "de"]) assert.deepEqual(voulues.filter((c) => !(c in langues[l])), [], l);
  const contenus = Object.keys(langues.fr).filter((c) => /^hameau\.(etat|suite|saison|moment|geste|place|decor|habitant)\./.test(c));
  assert.deepEqual(contenus.filter((c) => !voulues.includes(c)), []);
  for (const l of ["en", "de"]) assert.deepEqual(Object.keys(langues[l]).sort(), Object.keys(langues.fr).sort(), l);
});

test("au moins trois habitants ont leur voix ; une réplique tient en deux phrases courtes, sans chiffre ni reproche", () => {
  assert.ok(ECRITS.length >= 3);
  for (const l of ["fr", "en", "de"]) for (const id of ECRITS) for (const p of PAROLES) {
    const t = langues[l][`hameau.habitant.${id}.${p}`], phrases = t.split(/(?<=[.!?…])\s+(?!»)/);
    assert.ok(phrases.length <= 2, `${l} ${id}.${p} : ${t}`);
    for (const x of phrases) assert.ok(x.split(/\s+/).length <= 14, `${l} ${id}.${p} : ${x}`);
    assert.doesNotMatch(t, /\d/, `${l} ${id}.${p}`);
    if (p === "retour") assert.doesNotMatch(t, /longtemps|enfin|absen|manqu|disparu|long time|at last|missed|away|gone|lange|endlich|vermisst|fort gewesen/i, `${l} ${id}`);
  }
});

test("aucun texte ne compte à rebours, ne vend ni ne parle du corps", () => {
  for (const l of ["fr", "en", "de"]) for (const [c, t] of Object.entries(langues[l])) for (const x of typeof t === "string" ? [t] : Object.values(t))
    assert.doesNotMatch(x, /\b(perdu|dégradé|abandonné|poids|calorie|acheter|vite|dépêche|lost|abandoned|weight|buy|hurry|verloren|verlassen|kaufen|beeil)/i, `${l} ${c}`);
});
