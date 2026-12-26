// Les textes de l'Atlas ont une seule source : mobile/src/i18n/messages/atlas.ts (français, anglais, allemand). Le site connecté reste en
// français : ce script en tire js/textes/atlas.js, chargé seulement par l'Aventure et la fin d'une séance quand l'Atlas est ouvert.
//   node tools/build-atlas-textes.mjs           → écrit le fichier
//   node tools/build-atlas-textes.mjs --check   → refuse une différence (lancé par tests/atlas-textes.test.mjs)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
export const SORTIE = "js/textes/atlas.js";

/** Les trois langues du catalogue de l'application, lues sans la lancer. */
export function catalogue() {
  const source = readFileSync(`${RACINE}mobile/src/i18n/messages/atlas.ts`, "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const m = { exports: {} };
  new Function("require", "module", "exports", outputText)(() => ({ defineMessages: (d) => d }), m, m.exports);
  return m.exports.default;
}

export function contenu(fr = catalogue().fr) {
  const arbre = {};
  for (const [cle, v] of Object.entries(fr)) {
    const morceaux = cle.split(".").slice(1), feuille = morceaux.pop();
    let o = arbre;
    for (const k of morceaux) o = o[k] ||= {};
    if (feuille in o) throw new Error(`${cle} est à la fois un texte et un groupe`);
    o[feuille] = typeof v === "string" ? v : { un: v.one.replaceAll("{count}", "{n}"), plusieurs: v.other.replaceAll("{count}", "{n}") };
  }
  return `/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/atlas.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const ATLAS = ${JSON.stringify(arbre, null, 2).replace(/^/gm, "  ").trim().replace(/"([a-zA-Z_]\w*)":/g, "$1:")};
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.atlas = ATLAS;
  if (typeof module !== "undefined") module.exports = ATLAS;
})(typeof window === "undefined" ? globalThis : window);
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const neuf = contenu();
  if (process.argv.includes("--check")) {
    if (readFileSync(RACINE + SORTIE, "utf8") !== neuf) { console.error(`${SORTIE} n'est plus à jour : node tools/build-atlas-textes.mjs`); process.exit(1); }
    console.log(`${SORTIE} est à jour`);
  } else { writeFileSync(RACINE + SORTIE, neuf); console.log(`${SORTIE} écrit`); }
}
