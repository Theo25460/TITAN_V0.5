// Les images des deux magasins (tools/store-screenshots.mjs), sans navigateur : la liste, les tailles demandées, et le village qu'elles montrent.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { ECRANS, LANGUES, MAGASINS, images, village } from "../tools/store-screenshots.mjs";
const V = createRequire(import.meta.url)("../js/core/village-moteur.js");

test("six écrans, le village en deuxième, dans les trois langues et pour les deux magasins", () => {
  assert.equal(ECRANS[1].nom, "02-village");
  assert.deepEqual(LANGUES, ["fr", "en", "de"]);
  const noms = images().map((x) => x.fichier);
  assert.equal(noms.length, 36);
  assert.equal(new Set(noms).size, 36);
  const lisez = readFileSync(new URL("../mobile/docs/play-store/README.md", import.meta.url), "utf8");
  for (const e of ECRANS) assert.ok(lisez.includes(`| \`${e.nom}\` | ${e.montre} |`), e.nom);
});

test("les tailles : 2:1 au plus pour Google, 6,9 pouces pour Apple, sans demi-pixel", () => {
  const [google, apple] = MAGASINS;
  assert.ok(google.hauteur <= 2 * google.largeur && google.largeur >= 1080);
  assert.deepEqual([apple.largeur, apple.hauteur], [1320, 2868]);
  for (const m of MAGASINS) for (const cote of [m.largeur, m.hauteur]) assert.equal(Math.round(Math.round(cote / m.densite) * m.densite), cote);
});

test("le village montré est joué par les vraies règles : tout est bâti, rien n'est abîmé, aucune attaque n'approche", () => {
  const { etat, seances } = village();
  for (const id of Object.keys(V.BATIMENTS)) assert.ok(etat.batiments[id] >= 1, id);
  assert.equal(etat.degats, null);
  assert.equal(etat.attaque.arrive, null);
  assert.ok(seances.length > 100);
  assert.deepEqual(village().etat, etat, "deux passages, le même village");
});
