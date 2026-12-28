// La page à lire : tous les textes joués des Marées, dans l'ordre d'une partie. Écrite par batir.mjs, jamais à la main.
import { createRequire } from "node:module";
import T from "./textes.mjs";
import { INTERIEURS } from "./interieurs.mjs";
import { EFFACES } from "./effaces.mjs";
import { effacesALire, visitesALire } from "../commun/page.mjs";
import { FANTIN, QUETES } from "./quetes-sport.mjs";
const P = createRequire(import.meta.url)("./atlas-marees.js");

const SAVOIRS = { "savoir.parole.1": "avec le savoir Parole", "savoir.parole.3": "Parole, rang 3", "savoir.traversee.3": "Traversée, rang 3", "savoir.ouvrage.1": "avec le savoir Ouvrage" };
const dire = (j) => {
  if (Array.isArray(j)) return j.map(dire).join(" ou ");
  if (SAVOIRS[j]) return SAVOIRS[j];
  if (j.startsWith("aube:")) return "selon un choix fait dans l’Aube";
  const non = j.startsWith("!"), [famille, reste] = j.replace("!", "").split("."), [nom, valeur] = reste.split("=");
  const t = { ouvrage: () => (valeur ? `« ${T.maniere[`${nom}-${valeur}`]} »` : `« ${T.ouvrage[nom]} » fait`), scene: () => `« ${T.scene[nom].titre} » vue`, epreuve: () => "épreuve passée", balise: () => `balise « ${T.lieu[nom]} » allumée`, objet: () => (T.objet[nom] ? `avec ${T.objet[nom]}` : `avec : ${nom}`) }[famille]?.() || j;
  return non ? `avant : ${t}` : t;
};
export function page() {
  const l = ["# Les textes des Marées", "", "Page écrite par `node tools/grand-jeu/marees/batir.mjs`. Pour changer un mot, change `textes.mjs`, `interieurs.mjs`, `effaces.mjs` ou `quetes-sport.mjs`, puis relance.", "", "## Lieu par lieu"];
  for (const [id, lieu] of Object.entries(P.lieux)) {
    l.push("", `### ${T.lieu[id]}`, "", T.vue[id]);
    for (const [s, sc] of Object.entries(P.scenes)) if (sc.lieu === id) {
      const t = T.scene[s], si = (sc.si || []).map(dire).join(", ");
      l.push("", `**${t.titre}**${sc.qui ? ` · ${T.qui[sc.qui]}` : ""}${si ? ` · *${si}*` : ""}${sc.interieur ? " · *à la fin de la visite*" : ""}`, "", ...["l1", "l2", "l3"].filter((k) => t[k]).map((k) => `> ${t[k]}  `));
      l.push("", ...Object.entries(sc.reponses).map(([r, x]) => `- ${t[r]}${x.cout ? ` (${x.cout} Élan)` : ""}${x.si ? ` *(${x.si.map(dire).join(", ")})*` : ""}${t[`${r}Suite`] ? ` → ${t[`${r}Suite`]}` : ""}`));
    }
    const refait = Object.keys(T.refait).filter((k) => k === id || k.startsWith(`${id}-`));
    if (refait.length) l.push("", `Une fois relevé : ${refait.map((k) => T.refait[k]).join(" / ")}`);
  }
  l.push("", "## Attendre la marée", "", ...Object.entries(T.attendre).map(([, t]) => `- ${t}`));
  l.push(...visitesALire(INTERIEURS), ...effacesALire(EFFACES, (e) => `la balise « ${T.lieu[e.lieu]} » brûle`));
  l.push("", "## Fantin et ses cinq quêtes de sport", "", `${FANTIN.manie} ${FANTIN.manque}`, "", ...FANTIN.bonjour.map((t) => `> ${t}  `), "", `- Si tu dis non : ${FANTIN.refus}`, `- Si tu fais une pause : ${FANTIN.pause}`);
  for (const q of Object.values(QUETES)) l.push("", `### ${q.nom}`, "", ...q.offre.map((t) => `> ${t}  `), "", `- Affiché : ${q.aide}`, ...(q.chaque.length ? [`- En route : ${q.chaque.join(" / ")}`] : []), `- À la fin : ${q.fin.join(" ")}`, `- À la clé : quelques pièces. ${q.signe}.`);
  l.push("", "## Les quêtes de la région", "", ...P.quetes.map((q) => `- **${T.quete[q.id]}** (${q.genre}) : ${q.etapes.map((e) => T.etape[`${q.id}-${e.id}`]).join(" → ")}`), "");
  return l.join("\n");
}
