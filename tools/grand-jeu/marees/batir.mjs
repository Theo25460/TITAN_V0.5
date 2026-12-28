// Dessine les tracés du plan de travail et écrit la région au format de tools/atlas-3d/donnees/aube.region.json.
//   node tools/grand-jeu/marees/batir.mjs             → écrit carte.traces et carte.eau dans atlas-marees.js, puis marees.region.json et la page à lire
//   node tools/grand-jeu/marees/batir.mjs --controle  → ne touche à rien, sort en erreur si un fichier n'est plus à jour
// Les places viennent du paquet, les noms de textes.mjs. Il manque « pano » : ces calques se tirent du relief des Lofoten, avec les outils de N11.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import TEXTES from "./textes.mjs";
import { page } from "./page.mjs";
import { ecrire } from "../commun/page.mjs";
import { redessiner, region, traces } from "../commun/carte.mjs";
const PACK = createRequire(import.meta.url)("./atlas-marees.js"), ici = (f) => new URL(f, import.meta.url);

/** Les morceaux de tracé posés sur l'eau : les trajets en canot, d'un bord à l'autre. */
const eau = () => Object.fromEntries(Object.entries(PACK.chemins).filter(([, c]) => c.maree === "haute").map(([id]) => [id, [1, 8]]));
const particuliers = {
  lieu: (l) => (l.epreuveBasse ? { trialLow: l.epreuveBasse } : {}),
  chemin: (c) => (c.maree ? { tide: c.maree === "basse" ? "low" : "high" } : {}),
  plus: { tide: { start: "low" } },
};
export const fichiers = () => ({
  "atlas-marees.js": redessiner(readFileSync(ici("atlas-marees.js"), "utf8"), traces(PACK), eau()),
  "marees.region.json": `${JSON.stringify(region(PACK, TEXTES, particuliers))}\n`,
  "../../../docs/human-design-iii/grand-jeu/histoire/05-textes-des-marees.md": page(),
});

if (process.argv[1]?.endsWith("marees/batir.mjs")) ecrire(fichiers(), ici, { readFileSync, writeFileSync });
