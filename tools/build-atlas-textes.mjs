// Les textes de l'Atlas, de la Cordée, du personnage, du hameau, du cairn, de la crête du plan, des trouvailles, du village et de la convalescence ont une seule source :
// mobile/src/i18n/messages/atlas.ts, commune.ts, personnage.ts, hameau.ts, cairn.ts, crete.ts, trouvailles.ts, village.ts et convalescence.ts (français, anglais, allemand). Le
// site connecté reste en français : ce script en tire js/textes/atlas.js, commune.js, personnage.js, hameau.js, cairn.js, crete.js,
// trouvailles.js, village.js et convalescence.js, chargés seulement par les écrans qui les montrent, quand leur drapeau est ouvert.
//   node tools/build-atlas-textes.mjs           → écrit les fichiers
//   node tools/build-atlas-textes.mjs --check   → refuse une différence (lancé par tests/atlas-textes.test.mjs)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
export const sortie = (nom) => `js/textes/${nom}.js`;
export const SORTIE = sortie("atlas");
const NOMS = ["atlas", "commune", "personnage", "hameau", "cairn", "crete", "trouvailles", "village", "convalescence"];

/** Les trois langues d'un catalogue de l'application, lues sans la lancer. */
export function catalogue(nom = "atlas") {
  const source = readFileSync(`${RACINE}mobile/src/i18n/messages/${nom}.ts`, "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const m = { exports: {} };
  new Function("require", "module", "exports", outputText)(() => ({ defineMessages: (d) => d }), m, m.exports);
  return m.exports.default;
}

export function contenu(fr = catalogue().fr, nom = "atlas") {
  const NOM = nom.toUpperCase();
  const arbre = {};
  for (const [cle, v] of Object.entries(fr)) {
    const morceaux = cle.split(".").slice(1), feuille = morceaux.pop();
    let o = arbre;
    for (const k of morceaux) o = o[k] ||= {};
    if (feuille in o) throw new Error(`${cle} est à la fois un texte et un groupe`);
    o[feuille] = typeof v === "string" ? v : { un: v.one.replaceAll("{count}", "{n}"), plusieurs: v.other.replaceAll("{count}", "{n}") };
  }
  return `/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/${nom}.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const ${NOM} = ${JSON.stringify(arbre, null, 2).replace(/^/gm, "  ").trim().replace(/"([a-zA-Z_]\w*)":/g, "$1:")};
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.${nom} = ${NOM};
  if (typeof module !== "undefined") module.exports = ${NOM};
})(typeof window === "undefined" ? globalThis : window);
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) for (const nom of NOMS) {
  const fichier = sortie(nom), neuf = contenu(catalogue(nom).fr, nom);
  if (process.argv.includes("--check")) {
    if (readFileSync(RACINE + fichier, "utf8") !== neuf) { console.error(`${fichier} n'est plus à jour : node tools/build-atlas-textes.mjs`); process.exit(1); }
    console.log(`${fichier} est à jour`);
  } else { writeFileSync(RACINE + fichier, neuf); console.log(`${fichier} écrit`); }
}
