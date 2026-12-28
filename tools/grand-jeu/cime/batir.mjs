// Dessine les tracés du plan de travail et écrit la région au format de tools/atlas-3d/donnees/aube.region.json.
//   node tools/grand-jeu/cime/batir.mjs             → écrit carte.traces dans atlas-cime.js, puis cime.region.json et la page à lire
//   node tools/grand-jeu/cime/batir.mjs --controle  → ne touche à rien, sort en erreur si un fichier n'est plus à jour
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import TEXTES from "./textes.mjs";
import { page } from "./page.mjs";
import { ecrire } from "../commun/page.mjs";
import { redessiner, region, traces } from "../commun/carte.mjs";
const PACK = createRequire(import.meta.url)("./atlas-cime.js"), ici = (f) => new URL(f, import.meta.url);
export const fichiers = () => ({
  "atlas-cime.js": redessiner(readFileSync(ici("atlas-cime.js"), "utf8"), traces(PACK), {}),
  "cime.region.json": `${JSON.stringify(region(PACK, TEXTES))}\n`,
  "../../../docs/human-design-iii/grand-jeu/histoire/10-textes-de-la-cime.md": page(),
});
if (process.argv[1]?.endsWith("cime/batir.mjs")) ecrire(fichiers(), ici, { readFileSync, writeFileSync });
