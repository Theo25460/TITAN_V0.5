// NAV-18 (L5) : quatre mondes, un nom chacun, le même partout. Le glossaire est js/renaissance-catalog.js ; ce fichier compare tous
// les autres catalogues à lui, dans le site et dans la copie de l'application, puis cherche les anciens noms dans le code livré.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync, readFileSync, statSync } from "node:fs";
const require = createRequire(import.meta.url);
const RACINE = new URL("..", import.meta.url).pathname;
const GLOSSAIRE = { aube: "La vallée de l’Aube", marees: "L’archipel des Marées", forge: "Les forges d’Obsidienne", aurores: "La citadelle des Aurores" };
const ANCIENS = /Vallée de l’Aube|[ÎîIi]les des Marées|Forge des Titans|Hauts des Aurores|[dDaA](?:es|ux) Hauts\b/;
const minuscule = (nom) => nom[0].toLocaleLowerCase("fr") + nom.slice(1);

for (const [ou, dossier] of [["le site", "js/core/"], ["l’application", "mobile/src/core/web/"]]) {
  test(`${ou} : le catalogue, les rencontres, les récits, les indices et la sortie GPS donnent les mêmes noms`, () => {
    const catalogue = require(RACINE + (dossier === "js/core/" ? "js/renaissance-catalog.js" : `${dossier}renaissance-catalog.js`));
    const mondes = (catalogue.worlds || globalThis.TitanCodex.worlds);
    assert.deepEqual(Object.fromEntries(mondes.map((w) => [w.id, w.name])), GLOSSAIRE);
    const rpg = require(`${RACINE}${dossier}adventure-rpg.js`);
    assert.deepEqual(Object.fromEntries(rpg.worlds.map((w) => [w.id, w.name])), GLOSSAIRE);
    assert.deepEqual(require(`${RACINE}${dossier}gps-session.js`).WORLD_NAMES, Object.fromEntries(Object.entries(GLOSSAIRE).map(([id, nom]) => [id, minuscule(nom)])));
    const recits = readFileSync(`${RACINE}${dossier}adventure-chronicles.js`, "utf8"), indices = readFileSync(`${RACINE}${dossier}adventure-quests.js`, "utf8");
    // Les trois éclats d'une balise : Élan ne se dit plus (section 5). Les clés, elles, restent celles du serveur.
    const { rewardName } = require(`${RACINE}${dossier}campaign-quests.js`);
    assert.deepEqual(["days", "effort", "note", "elan"].map(rewardName), ["Éclat de constance", "Éclat d’effort", "Éclat de mémoire", null]);
    for (const [id, nom] of Object.entries(GLOSSAIRE)) {
      assert.ok(recits.includes(`${id}:'${nom}'`), `récits : ${id}`);
      assert.ok(indices.includes(`'world.${id}':'${minuscule(nom)}'`), `indices : ${id}`);
    }
  });
}

test("aucun ancien nom ne reste dans le code du site ni dans l’application", () => {
  const fichiers = (d) => readdirSync(RACINE + d).flatMap((f) => { const c = `${d}/${f}`; return statSync(RACINE + c).isDirectory() ? (/vendor|node_modules/.test(f) ? [] : fichiers(c)) : /\.(js|ts|tsx)$/.test(f) ? [c] : []; });
  const restes = [...fichiers("js"), ...fichiers("mobile/src")].flatMap((f) => readFileSync(RACINE + f, "utf8").split("\n").flatMap((l, i) => (ANCIENS.test(l) && !/^\s*(\/\/|\/?\*)/.test(l) ? [`${f}:${i + 1}`] : [])));
  assert.deepEqual(restes, []);
});

test("AVE-13 : une histoire ne parle ni de points, ni de monnaie, ni de condition", () => {
  const rpg = require(`${RACINE}js/core/adventure-rpg.js`);
  for (const w of rpg.worlds) for (const n of rpg.path(w.id)) for (const t of [n.story, ...n.endings]) {
    assert.doesNotMatch(t, /\bXP\b|crédit|facultati|supplémentaire|confirmé|sans délai|objectif/i, `${w.id} ${n.ordinal} : ${t}`);
    for (const phrase of t.split(/[.!?] /)) assert.ok(phrase.split(/\s+/).length <= 20, phrase);
  }
  for (const w of globalThis.TitanCodex.worlds) for (const b of w.chapters) assert.ok(b.story.split(/\s+/).length <= 20, b.story);
});
