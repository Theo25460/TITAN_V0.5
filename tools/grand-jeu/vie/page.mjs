/* La page de démonstration : le village vu de haut, une pastille par personne. Tout tient dans un seul fichier, sans aucun appel.
     node tools/grand-jeu/vie/page.mjs   écrit demo.html ; l'ouvrir dans un navigateur suffit */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HABITANTS } from "./habitants/index.mjs";
import { VILLAGES, ARRIVEES } from "./mesures.mjs";

const lire = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const nu = (f) => lire(f).replace(/^import .*;$/gm, "").replace(/^export \{[^}]*\};$/gm, "").replace(/^export default/gm, `const ${f.split("/").at(-1).replace(".mjs", "")} =`).replace(/^export /gm, "").trim();
export function page() {
  const code = ["lieux.mjs", ...Object.keys(HABITANTS).map((id) => `habitants/${id}.mjs`), "habitants/index.mjs", "animations.mjs", "moteur.mjs"].map((f) => `/* ${f} */\n${nu(f)}`).join("\n\n");
  return lire("demo.modele.html").replace("/*MOTEUR*/", () => `${code}\n\nconst VILLAGES = ${JSON.stringify(VILLAGES)}, ARRIVEES = ${JSON.stringify(ARRIVEES)};`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(new URL("demo.html", import.meta.url), page()); console.log("écrit : demo.html"); }
