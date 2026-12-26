// L'application Android et iPhone calcule avec une copie des règles du site (XP, sports, records, aventure). Une règle changée d'un seul côté
// donnerait deux résultats pour la même séance. L'essai de `mobile/` compare la copie à son propre relevé, et sa CI ne part que sur `mobile/**` :
// ce contrôle-ci compare chaque copie à sa source, octet par octet, à chaque `pnpm test`.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const racine = new URL("../", import.meta.url), COPIES = "mobile/src/core/web/";
const lire = (chemin) => readFileSync(new URL(chemin, racine));
// La liste est lue dans le texte : importer le script lancerait la recopie.
const liste = lire("mobile/scripts/sync-web-core.mjs").toString("utf8").match(/export const MODULES = \[([^\]]*)\]/)?.[1] ?? "";
const modules = [...liste.matchAll(/^\s*"(js\/[^"]+\.js)",?\s*$/gm)].map((m) => m[1]);
const copie = (module) => COPIES + module.split("/").pop();

test("la liste des modules partagés est lue en entier", () => {
  const relues = modules.map((m) => m.split("/").pop()).sort();
  assert.equal(new Set(relues).size, relues.length, "deux modules auraient la même copie");
  assert.deepEqual(relues, readdirSync(new URL(COPIES, racine)).filter((f) => f.endsWith(".js")).sort(), "une copie sans source dans MODULES, ou l'inverse");
});

test("chaque module partagé est identique sur le site et dans l'application", () => {
  const ecarts = modules.filter((m) => !lire(m).equals(lire(copie(m))));
  assert.deepEqual(ecarts, [], "modules différents dans l'application. Recopier : cd mobile && node scripts/sync-web-core.mjs .. $(git rev-parse HEAD), puis relancer aussi les essais de mobile/");
});
