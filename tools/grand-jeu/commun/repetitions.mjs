// Ce qui ne doit pas revenir d'une région à l'autre : une phrase, un titre, un nom de personne. Chaque région passe par ici dans son essai.
//   repetees({ textes: [T, INTERIEURS, …], scenes: T.scene, gens: T.qui, plus: ["Zélie"] }, "obsidienne") → []
// « avant » se remplit ici : une région nouvelle ajoute sa ligne, et les suivantes la lisent.
import { plat } from "./ton.mjs";
import ATLAS from "../../../js/textes/atlas.js";
import HAMEAU from "../../../js/textes/hameau.js";
import * as aube from "../aube/interieurs.mjs";
import MAREES from "../marees/textes.mjs";
import { INTERIEURS as VISITES_MAREES } from "../marees/interieurs.mjs";
import { FANTIN } from "../marees/quetes-sport.mjs";
import OBSIDIENNE from "../obsidienne/textes.mjs";
import { INTERIEURS as VISITES_OBSIDIENNE } from "../obsidienne/interieurs.mjs";
import { ZELIE } from "../obsidienne/quetes-sport.mjs";
import CIME from "../cime/textes.mjs";
import { INTERIEURS as VISITES_CIME } from "../cime/interieurs.mjs";
import * as nuit from "../cime/fin.mjs";
import * as apres from "../cime/apres.mjs";

export const REGIONS = {
  hameau: { textes: [HAMEAU.habitant], scenes: {}, gens: Object.fromEntries(Object.entries(HAMEAU.habitant).map(([id, h]) => [id, h.nom])), plus: [] },
  aube: { textes: [ATLAS, aube.INTERIEURS, aube.TEXTES], scenes: ATLAS.scene, gens: ATLAS.qui, plus: ["Aurel", "Firmin"] },
  marees: { textes: [MAREES, VISITES_MAREES], scenes: MAREES.scene, gens: MAREES.qui, plus: [FANTIN.nom, "Armande", "Gérard"] },
  obsidienne: { textes: [OBSIDIENNE, VISITES_OBSIDIENNE], scenes: OBSIDIENNE.scene, gens: OBSIDIENNE.qui, plus: [ZELIE.nom, "Basile"] },
  cime: { textes: [CIME, VISITES_CIME, nuit.APAISES, nuit.FOYERS, nuit.GARDIENS, nuit.MONTENT, nuit.AUTRES, apres.HABITANTS, apres.LES_NOTRES, apres.VOISINS, apres.SAISONS, apres.CE_QUI_RESTE, apres.APRES_COUP], scenes: CIME.scene, gens: CIME.qui, plus: ["Constant"] },
};
/** Qui a le droit de revenir : son histoire est écrite sur deux régions, ou il traverse tout le pays. */
export const REVIENNENT = ["Solenne", "Balt", "Isaure", "Aurel", "Edda", "Yuna", "Hermine"];
/** Deux refrains reviennent exprès : la question du Premier Passeur et le rythme du phare. Les mots des règles et des quêtes aussi : on ne réapprend pas un geste à chaque région. */
const EXPRES = /C’est encore loin|Sept secondes de nuit/, REGLES = /^(geste|gesteAide|etape|carte|ferme|type|parler|qui|duel|coup)\./;
export const phrases = (o) => plat(o).flatMap(([c, t]) => (REGLES.test(c) ? [] : t.split(/(?<=[.!?…])\s+/).map((x) => x.replace(/[«»\s]+/g, " ").trim()).filter((x) => x.split(" ").length >= 4 && !EXPRES.test(x))));
const titres = (scenes) => Object.values(scenes || {}).map((s) => s.titre).filter(Boolean), prenom = (n) => n.split(/[ ,]/)[0];
const noms = (r) => [...Object.values(r.gens || {}), ...(r.plus || [])].map(prenom).filter((n) => !/^(Le|La|L’\S+)$/.test(n));

/** Tout ce que cette région reprend à une autre. Vide : rien. */
export function repetees(ici, moi) {
  const autres = Object.entries(REGIONS).filter(([id]) => id !== moi), out = [], t = titres(ici.scenes);
  for (const [id, r] of autres) {
    const p = new Set(r.textes.flatMap(phrases)), v = new Set(titres(r.scenes)), n = new Set(noms(r));
    for (const x of new Set(ici.textes.flatMap(phrases))) if (p.has(x)) out.push(`phrase · ${id} · ${x}`);
    for (const x of t) if (v.has(x)) out.push(`titre · ${id} · ${x}`);
    for (const x of new Set(noms(ici))) if (n.has(x) && !REVIENNENT.includes(x)) out.push(`nom · ${id} · ${x}`);
  }
  for (const x of new Set(t.filter((y, i) => t.indexOf(y) !== i))) out.push(`titre en double · ${x}`);
  return out;
}
/** Tous les prénoms déjà pris dans le pays. */
export const prenomsPris = () => [...new Set(Object.values(REGIONS).flatMap(noms))].sort((a, b) => a.localeCompare(b, "fr"));
