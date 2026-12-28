// La page à lire : tous les textes joués de la Cime, dans l'ordre d'une partie, puis la nuit de la fin et l'après. Écrite par batir.mjs, jamais à la main.
import HAMEAU from "../../../js/textes/hameau.js";
import ATLAS from "../../../js/textes/atlas.js";
import MAREES from "../marees/textes.mjs";
import OBSIDIENNE from "../obsidienne/textes.mjs";
import TEXTES from "./textes.mjs";
import { INTERIEURS } from "./interieurs.mjs";
import { CALMES, CIME as P, arriver } from "./avant.mjs";
import { APAISES, AUTRES, FOYERS, GARDIENS, MONTENT, nuit } from "./fin.mjs";
import { APRES_COUP, CE_QUI_RESTE, HABITANTS, LES_NOTRES, SAISONS, VOISINS } from "./apres.mjs";
import { DEFENSES, lieuxALire, quetesALire, visitesALire } from "../commun/page.mjs";

// Les objets venus d'ailleurs gardent leur nom.
const T = { ...TEXTES, objet: { ...ATLAS.objet, ...MAREES.objet, ...OBSIDIENNE.objet, ...TEXTES.objet } };
const NOMS = { ...Object.fromEntries(Object.entries(HAMEAU.habitant).map(([id, h]) => [id, h.nom])), isaure: "Isaure", aurel: "Aurel", premier: "Le Premier Passeur", osmin: "Osmin",
  balt: "Balt", solenne: "Solenne", yuna: "Yuna", kelig: "Kelig", mahaut: "Mahaut", brune: "Brune", sidonie: "Sidonie", marceau: "Marceau", edda: "Edda", firmin: "Firmin", armande: "Armande", basile: "Basile", hermine: "Hermine" };
const SAISON = { printemps: "Printemps", ete: "Été", automne: "Automne", hiver: "Hiver" };
const OU = { marees: "Les Marées", obsidienne: "Obsidienne", aurores: "Les Aurores" };
const marques = () => ["", "## Ce que l’on voit en plus, selon ce qu’on a fait", "", ...Object.entries(P.carte.marques).map(([id, m]) => `- ${T.lieu[m.lieu]} : ${T.marque[id]}`)];
const voir = (faits, gens) => nuit(arriver(faits), gens).flatMap((i) => [...i.textes.map((t) => `> ${t}  `), ">"]).slice(0, -1);
/** Trois personnes, trois nuits : la même fonction, avec trois passés différents. */
export const EXEMPLES = {
  "Tout a été fait, les lettres données, le village au complet": [{ "aube:scene.lettres": "donner", "aube:epreuve.porte": "reconnu", "marees:epreuve.passe": "reconnu", "obsidienne:epreuve.gueule": "reconnu", "aurores:epreuve.pente": "reconnu", "marees:scene.foyer": "allumer", "obsidienne:scene.seul": "nourrir", "aurores:scene.cercleneige": "allumer", ...Object.fromEntries(CALMES.map((c) => [c, 1])) }, Object.keys(MONTENT)],
  "Un chemin plus court : les lettres brûlées, quelques Effacés apaisés": [{ "aube:scene.lettres": "bruler", "aube:epreuve.porte": "franchi", "marees:epreuve.passe": "reconnu", "obsidienne:epreuve.gueule": "franchi", "aurores:epreuve.pente": "franchi", "marees:scene.foyer": "couvrir", "obsidienne:scene.seul": "nourrir", "aube:ouvrage.barque": 1, "obsidienne:balise.enclume": 1, "aurores:balise.clocher": 1 }, ["odile", "tomaz", "joren"]],
  "Tout droit : aucun Effacé, aucun foyer, personne au village": [{}, []],
};

export function page() {
  const l = ["# Les textes de la Cime", "", "Page écrite par `node tools/grand-jeu/cime/batir.mjs`. Pour changer un mot, change `textes.mjs`, `interieurs.mjs`, `fin.mjs` ou `apres.mjs`, puis relance.",
    "", "Une scène en deux ou trois versions n’en montre qu’une à chaque personne. La condition est en italique."];
  l.push(...lieuxALire(P, T), ...marques(), ...visitesALire(INTERIEURS).map((x) => (x === "## Les trois visites" ? "## Le mur" : x)), ...quetesALire(P, T));
  l.push("", "## La nuit de la fin", "", "Elle commence quand Hermine a fini de compter. Une image à la fois, au toucher.");
  for (const [nom, [faits, gens]] of Object.entries(EXEMPLES)) l.push("", `### ${nom}`, "", ...voir(faits, gens));
  l.push("", "### Toutes les phrases possibles", "", "**Les habitants, chacun avec ce qu’il a monté**", "", ...Object.values(MONTENT).map((t) => `- ${t}`));
  l.push("", "**Les Effacés apaisés**", "", ...Object.values(APAISES).map(([, t]) => `- ${t}`), "", `S’il en reste : ${AUTRES.gris} / ${AUTRES.grises}`);
  l.push("", "**Ses foyers**", "", ...Object.entries(FOYERS).map(([r, f]) => `- ${OU[r]}. Allumé : ${f.oui} Laissé prêt : ${f.non}`));
  l.push("", "**Les gardiens**", "", ...Object.entries(GARDIENS).map(([id, g]) => `- ${NOMS[id]}. Reconnu, il ou elle reste : ${g.reste} Sinon : ${g.part}`));
  const gens = (o) => Object.entries(o).flatMap(([id, h]) => ["", `**${NOMS[id]}**${h.ou ? ` · *${h.ou}*` : ""}`, "", `> ${h.fin}  `, `> ${h.calme}  `, `> ${h.projet}  `, "", `À la saison d’après : ${h.ensuite}`]);
  l.push("", "## L’après", "", "Trois phrases chacun, dites un jour ou l’autre, puis une quatrième à la saison suivante.", "", "### Les habitants du village", ...gens(HABITANTS), "", "### Ceux de l’histoire", ...gens(LES_NOTRES));
  l.push("", "### Ailleurs, la première fois que l’on repasse", "", ...Object.entries(VOISINS).map(([id, t]) => `- **${NOMS[id]}** : ${t}`));
  l.push("", "## Les saisons");
  for (const [id, s] of Object.entries(SAISONS)) l.push("", `### ${SAISON[id]} : ${s.page}`, "", `*Il est arrêté là : ${s.ou} Avec ${NOMS[s.habitant]}.*`, "", ...s.ouverture.map((t) => `> ${t}  `), "", `- L’Effacé : ${s.efface}. ${s.origine} ${s.geste}`, `- Point faible : ${DEFENSES[s.faible]}. Apaisé : ${s.apaise}`, `- Ce qui reste au village : ${s.reste}`);
  l.push("", "## Ce qui donne envie de rester", "", ...CE_QUI_RESTE.map((t) => `- ${t}`));
  const t = APRES_COUP.lettrestard;
  l.push("", "## Une scène de l’Aube, si on la joue après la fin", "", `**${t.titre}** · Isaure et Aurel`, "", `> ${t.l1}  `, `> ${t.l2}  `, "", `- ${t.donner} → ${t.donnerSuite}`, `- ${t.bruler} → ${t.brulerSuite}`, "");
  return l.join("\n");
}
