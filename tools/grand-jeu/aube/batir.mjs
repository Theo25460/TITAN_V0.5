// La page à lire de ce qui complète la vallée de l'Aube.
//   node tools/grand-jeu/aube/batir.mjs [--controle]
import * as fs from "node:fs";
import { createRequire } from "node:module";
import { ecrire, effacesALire, visitesALire } from "../commun/page.mjs";
import { COMPLEMENT, INTERIEURS, TEXTES as T } from "./interieurs.mjs";
import { EFFACES } from "./effaces.mjs";
const LIEUX = createRequire(import.meta.url)("../../../js/textes/atlas.js").lieu;
const QUAND = { mine: "à la fin de la visite, une fois le puits réparé", cave: "à la fin de la visite, une fois le refuge refait", dessous: "à la fin de la visite, une fois l’air des pierres joué", moufle: "si tu as choisi de porter la moufle à Isaure", firmin: "une fois la porte ouverte, avec le caillou dans le sac" }, QUI = { isaure: "Isaure", veilleur: "le Veilleur de pierre" };
const APAISE = { "ouvrage.barque": "la barque du ponton est réparée", "balise.atelier": "la balise de l’atelier brûle", "balise.montee": "la balise de la montée brûle" };

export function page() {
  const l = ["# La vallée de l’Aube, complétée", "", "Page écrite par `node tools/grand-jeu/aube/batir.mjs`. Pour changer un mot, change `interieurs.mjs` ou `effaces.mjs`, puis relance.", "",
    "Trois visites, trois Effacés, cinq scènes. Aucun Élan, aucune balise, aucun chemin en plus : une partie déjà commencée ne change pas.",
    "Les trois Effacés sont ceux de la planche dessinée sur `claude/grand-jeu-planches`.", "", "## Les cinq scènes"];
  for (const [s, sc] of Object.entries(COMPLEMENT.scenes)) {
    const t = T.scene[s];
    l.push("", `**${t.titre}** · ${LIEUX[sc.lieu]}${sc.qui ? ` · ${QUI[sc.qui]}` : ""} · *${QUAND[s]}*`, "", ...["l1", "l2", "l3"].filter((k) => t[k]).map((k) => `> ${t[k]}  `), "", ...Object.keys(sc.reponses).map((r) => `- ${t[r]} → ${t[`${r}Suite`]}`));
  }
  l.push("", "## Les trouvailles", "", ...Object.keys(T.objet).map((o) => `- **${T.objet[o]}.** ${T.objetAide[o]}`));
  l.push(...visitesALire(INTERIEURS), ...effacesALire(EFFACES, (e) => APAISE[e.apaise]), "");
  return l.join("\n");
}
export const fichiers = () => ({ "../../../docs/human-design-iii/grand-jeu/histoire/06-aube-completee.md": page() });
if (process.argv[1]?.endsWith("aube/batir.mjs")) ecrire(fichiers(), (f) => new URL(f, import.meta.url), fs);
