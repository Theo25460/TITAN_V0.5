// Le village en anglais et en allemand, pour l'application : tout ce que les règles choisissent en français a sa traduction, au même rang, avec les mêmes trous.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { LANGUES as JEU } from "../tools/village/langues-jeu.mjs";

const require = createRequire(import.meta.url);
globalThis.TitanAtlas = require("../js/core/atlas-moteur.js");
require("../js/core/village-moteur.js");
const W = require("../js/core/village-vie.js"), P = require("../js/core/village-phrases.js");
require("../js/core/village-souvenirs.js"); require("../js/core/village-souvenirs-langues.js"); require("../mobile/src/core/village-langues.generated.js");
const L = globalThis.TitanVillageLangues, FRANCAIS = /[«»]|\b(?:le|les|une|est|dans|avec|pour|personne|village est)\b/;
const { MOMENTS, HABITANTS } = L.M["progression/habitants.mjs"], A = L.M["progression/annee.mjs"], { SURPRISES } = L.M["progression/bibliotheque.mjs"];

for (const langue of ["en", "de"]) test(`${langue} : moments, fêtes, saisons, temps qui passe, métiers et petites choses`, () => {
  const { souvenirs: s, registre } = L.M[`memoire/langues/${langue}/index.mjs`].default, petites = L.M[`phrases/langues/village/${langue}/surprises.mjs`].default, dits = [];
  const dit = (t, quoi) => { assert.ok(typeof t === "string" && t.trim(), quoi); dits.push([t, quoi]); };
  for (const m of MOMENTS) dit(s.MOMENT_TEXTE[m.id], m.id);
  for (const f of A.FETES) { dit(s.FETES[f.id][0], f.id); assert.equal(s.FETES[f.id][1].length, f.ans.length, f.id); s.FETES[f.id][1].forEach((t) => dit(t, f.id)); assert.equal(new Set(f.ans).size, f.ans.length, f.id); }
  for (const [n, faces] of Object.entries(A.SAISONS)) { assert.equal(s.SAISONS[n].length, faces.length, n); s.SAISONS[n].forEach((t) => dit(t, n)); assert.equal(new Set(faces).size, faces.length, n); }
  for (const t of A.TEMPS_QUI_PASSE) { dit(s.TEMPS_TEXTE[t.id], t.id); assert.doesNotMatch(t.id, /^(?:fete|saison)-/); }
  for (const h of Object.keys(HABITANTS)) dit(registre.metier[h], h);
  const gens = Object.keys(HABITANTS);
  for (const x of SURPRISES) {
    const fixes = x.qui.filter((q) => q.length > 1), libres = gens.filter((g) => !fixes.includes(g)).slice(0, x.qui.length - fixes.length), t = L.dire(petites, L.DE[langue], { id: x.id, qui: [...fixes, ...libres] });
    dit(t, x.id); assert.doesNotMatch(t, /[{}]|undefined/, x.id);
  }
  for (const [t, quoi] of dits) assert.doesNotMatch(t, langue === "en" ? FRANCAIS : /[«»]|\b(?:les|une|est|dans|avec|pour|personne)\b/, `${quoi} : ${t}`);
});
test("un an de village : chaque changement et chaque petite chose vus en français se disent dans les deux langues", () => {
  const habitants = Object.fromEntries(Object.keys(HABITANTS).map((h) => [h, "2026-01-02"])), changes = {};
  let n = 0;
  for (let j = 0; j < 730; j++) {
    const jour = new Date(Date.UTC(2026, 0, 2 + j)).toISOString().slice(0, 10), c = A.change({ ouvert: "2026-01-02", jour, habitants, vus: changes });
    if (!c) continue;
    changes[c.id] = jour; n++;
    const [genre, id] = c.id.split("-"), de = genre === "fete" ? A.FETES.find((f) => f.id === id).ans : genre === "saison" ? A.SAISONS[id] : null;
    if (de) assert.ok(de.includes(c.texte), c.id); else assert.ok(A.TEMPS_QUI_PASSE.some((t) => t.id === c.id), c.id);
  }
  assert.ok(n > 30, `${n}`);
});
test("les habitants : la même phrase, le même identifiant, dans les trois langues", () => {
  const derniere = P.seanceDeTitan({ id: "s", sport: "running", unit: "km", val: 8, date: "2026-12-28T08:00:00.000Z", details: { duration: 45 } });
  for (const habitant of Object.keys(HABITANTS)) {
    const [fr, en, de] = [null, L.LANGUES.en, L.LANGUES.de].map((langue) => P.phrase({ habitant, derniere, historique: [], jour: "2026-12-29", dites: [], langue }));
    assert.equal(en.id, fr.id); assert.equal(de.id, fr.id);
    assert.equal(new Set([fr.texte, en.texte, de.texte]).size, 3, habitant);
  }
});
test("les phrases du jeu : les mêmes mots que la relecture des traductions", async () => {
  // La version du jeu portée ici est plus ancienne que ces traductions : « abri » y veut dire « rester à l'abri » (il veut dire « en sortir » dans la suivante), et « defense » y existe encore.
  const ANCIENS = ["abri", "defense"];
  for (const langue of ["en", "de"]) {
    const jeu = await import(`../tools/grand-jeu/phrases/langues/village/${langue}/jeu.mjs`);
    for (const [k, v] of Object.entries(JEU[langue].VIE)) if (!ANCIENS.includes(k)) assert.equal(v.replace("{nom}", "Joren"), typeof jeu.VIE[k] === "function" ? jeu.VIE[k]({ avec: "joren" }) : jeu.VIE[k], `${langue} ${k}`);
    // La relecture nomme déjà tous les bâtiments ; ceux que ce jeu montre sont comptés dans tests/village-jeu.test.mjs.
    for (const [k, v] of Object.entries(JEU[langue].label)) assert.equal(v, jeu.ABIME.label[k], `${langue} ${k}`);
    for (const [k, v] of Object.entries(JEU[langue].T)) if (k in jeu.T) assert.deepEqual(v, jeu.T[k], `${langue} T.${k}`);
  }
  assert.ok(W.HABITANTS);
});
