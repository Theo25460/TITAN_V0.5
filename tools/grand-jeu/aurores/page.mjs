// La page à lire : tous les textes joués des Aurores, dans l'ordre d'une partie. Écrite par batir.mjs, jamais à la main.
import { createRequire } from "node:module";
import T from "./textes.mjs";
import { INTERIEURS } from "./interieurs.mjs";
import { EFFACES } from "./effaces.mjs";
import { effacesALire, lieuxALire, quetesALire, visitesALire } from "../commun/page.mjs";
const P = createRequire(import.meta.url)("./atlas-aurores.js");

const lieux = (ids) => ids.map((l) => T.lieu[l]).join(" ou ");
const LUMIERE = { "balise.biblio": "quand la balise de la bibliothèque brûle", "balise.plaine": "quand la balise de la plaine brûle", "balises.6": "quand six balises brûlent" };
const neige = () => ["", "## Lire la neige", "", ...Object.entries(T.neige).filter(([k]) => !["un", "plusieurs", "bouton"].includes(k)).map(([, t]) => `- ${t}`), "", "| Le sentier | On le lit depuis | Quand |", "|---|---|---|",
  ...Object.values(P.chemins).filter((c) => c.neige).map((c) => `| ${T.lieu[c.a]} → ${T.lieu[c.b]} | ${lieux(Object.keys(c.neige))} | ${Object.values(c.neige).flat().map((j) => LUMIERE[j]).join(", ") || "tout de suite"} |`)];

export function page() {
  const l = ["# Les textes des Aurores", "", "Page écrite par `node tools/grand-jeu/aurores/batir.mjs`. Pour changer un mot, change `textes.mjs`, `interieurs.mjs` ou `effaces.mjs`, puis relance."];
  l.push(...lieuxALire(P, T), ...neige(), ...visitesALire(INTERIEURS), ...effacesALire(EFFACES, (e) => `la balise « ${T.lieu[e.lieu]} » brûle`));
  l.push(...quetesALire(P, T), "");
  return l.join("\n");
}
