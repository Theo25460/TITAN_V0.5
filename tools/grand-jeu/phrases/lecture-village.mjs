/* La page de relecture des phrases du village : le français, l'anglais et l'allemand côte à côte. Les phrases à nombres viennent de vraies parties, jouées ici. */
import * as FR from "../progression/phrases.mjs";
import * as ECO from "../economie/phrases.mjs";
import { BATIMENTS as HUIT, plus } from "../economie/regles.mjs";
import * as REGLES from "../progression/regles.mjs";
import { BATIMENTS, PHASES, PIEGES } from "../progression/regles.mjs";
import { agir, avancer, nouvelle } from "../progression/partie.mjs";
import { SURPRISES } from "../progression/bibliotheque.mjs";
import { LANGUES } from "./langues/village/index.mjs";

const AUTRES = Object.values(LANGUES), DEBUT = "2026-04-06";
/** Une phrase par forme : les nombres et le nom du bâtiment ne comptent pas. */
function progression() {
  const vues = new Map();
  const dire = (quoi, args = [], module = FR) => {
    const fr = module[quoi](...args), cle = fr && `${quoi} ${fr.replace(/\d+(?: \d{3})*/g, "#").replace(/ (?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)/g, "")}`;
    if (fr && !vues.has(cle)) vues.set(cle, [fr, ...AUTRES.map((l) => l.progression[quoi](...args))]);
  };
  const ids = Object.keys(BATIMENTS), seances = [];
  let s = nouvelle({ ouvert: DEBUT, graine: 5 });
  for (let n = 0; n < 200; n++) {
    const jour = plus(DEBUT, n), faire = (action) => { try { s = agir(s, action, { jour }).etat; } catch (e) { if (!e.code) throw e; } };
    if (n % 7 < 4) seances.push({ jour, minutes: 45, cree: jour });
    s = avancer(s, seances, jour).etat;
    dire("enMain", [s]); dire("malus", [s]); dire("fragile", [s]); dire("fragile", [s, "marche"]);
    for (const id of ["tour", "forge", "scene", "moulin"]) dire("attend", [s, id, jour]);
    dire("etape", [s, "tour"]);
    if (s.attaque.arrive) { for (const quoi of ["approche", "prevue", "conseiller", "parer"]) dire(quoi, [s]); for (const id of ["clochettes", "braises"]) dire("pasEnVente", [s, id]); faire({ v: "regarder" }); }
    if (s.degats) { dire("laisserFaire", [s]); if (FR.onGarde) dire("onGarde", [s, jour]); if (n > 60) { dire("reparerTout", [s], ECO); dire("reparerUne", [s, s.degats.choses[0]], ECO); } }
    if (n % 9 === 0) faire({ v: "reparer" });
    if (n === 90) faire({ v: "pactiser" });
    for (let i = 0; i < 2; i++) faire({ v: "batir", id: ids[(n * 5 + i * 3) % ids.length] });
  }
  for (const quoi of ["etapeDabord", "signerPacte", "avantArret", "arrete"]) dire(quoi);
  for (const id of Object.keys(PIEGES)) dire("piege", [id]);
  for (const e of [{ passent: 0, n: 60 }, { passent: 1, crans: 1 }, { passent: 3, crans: 3 }, { passent: 1, crans: 0 }, ...(REGLES.EQUIPE ? [{ passent: 40, crans: 12, fuient: 9 }] : [])]) dire("apres", [e]);
  for (const e of [{}, { vague: "2027-01-08", pieces: "2027-01-05" }, { vague: "2026-12-30", pieces: "2026-12-30" }]) dire("rouvert", [e, "2026-12-30"]);
  return [...vues.values(), [FR.RENSEIGNEMENT, ...AUTRES.map((l) => l.progression.RENSEIGNEMENT)], ...Object.keys(ECO.CARAVANE).map((k) => [ECO.CARAVANE[k], ...AUTRES.map((l) => l.progression.CARAVANE[k])])];
}
const effets = () => Object.entries(HUIT).flatMap(([id, b]) => b.effets.map((e, i) => [`${FR.NOMS[id]}, niveau ${i + 1} : ${e}`, ...AUTRES.map((l) => `${l.progression.NOMS[id]}: ${l.progression.EFFETS[id][i]}`)]));
/** Le jeu : l'anglais et l'allemand seulement, son français est dans village/jeu/textes.mjs. */
const EXEMPLES = { parle: [{ avec: "nine" }], niveau: ["auberge", 2], etape: [PHASES[1], 4, 8], posee: [PHASES[2], 7, 8], image: ["forge"], attend: ["forge"], apres: ["ecurie", "forge"], inventee: ["…", "…"] };
const DOUBLES = { "T encore": [3], "VAGUE encore": [14], "T arrive": [["Ruben", "Nine"]], "VAGUE arrive": [12, true], "VAGUE risque": [{ ombres: 12, entrent: 4 }, 3], "VAGUE touche": ["forge"], "PIEGE conseil": [{ pieges: ["lanternes", "clochettes", "clochettes"], prix: 220, casses: 2 }], "PIEGE manque": [35, 2], "PIEGE acheter": [["lanternes", "braises"]], "PIEGE prets": [["braises"]], "PIEGE arrete": [{ arrete: 3 }], "PIEGE deja": [2], "PIEGE forge": [2], "PIEGE image": ["braises"], "VAGUE bilan": [["tour", "forge"]], "VAGUE suite": [["auberge"]], "VAGUE reparer": [["tour", "forge"], false], "ABIME tous": [3], "ABIME seuls": [2, 3], "ABIME laisserTous": [2] };
function jeu() {
  const plat = (v, groupe, k) => (typeof v === "string" ? [v] : typeof v === "function" ? [[v(...(DOUBLES[`${groupe} ${k}`] || EXEMPLES[k] || [60]))].flat().join(" ")] : Object.entries(v).flatMap(([x, y]) => plat(y, groupe, x)));
  const [a, b] = AUTRES.map((l) => ["FICHES", "VIE", "T", "VAGUE", "PIEGE", "ABIME"].flatMap((g) => plat(l.jeu[g], g)));
  return a.map((t, i) => [`${AUTRES[0].code} : ${t}`, b[i]]);
}
export function pageVillage() {
  const bloc = ([premier, ...L], codes) => ["", `- ${premier}`, ...L.map((t, i) => `  - ${codes[i]} : ${t}`)], codes = AUTRES.map((l) => l.code);
  return `${["# Le village en trois langues", "",
    "Français, anglais, allemand. Fichier écrit par `node tools/grand-jeu/phrases/lecture.mjs`.",
    "Pour changer un mot : `langues/village/en/` ou `langues/village/de/`. **À faire relire par des personnes dont c’est la langue maternelle.**",
    "", "**À la réunion avec `claude/vrai-jeu`** (référence des phrases du jeu : `b96c52ddf`) :", "",
    "- `tools/village/langues-jeu.mjs` et `liaison-jeu.mjs` sont à suivre : `abri` veut maintenant dire « Sort du refuge. », `defense` a disparu, une dizaine de gestes et de messages sont nouveaux. `ATTAQUE` est devenu `ABIME`, et `BATIMENTS` les fiches de `batiments.mjs`. Tout est écrit dans `langues/village/en/jeu.mjs` et `langues/village/de/jeu.mjs`, sous les mêmes noms.",
    "- Relancer `node --test tests/grand-jeu-village-langues.test.mjs` : dès que ces fichiers du jeu sont là, il compare chaque forme avec le français, et refuse un bâtiment ou un geste sans traduction. Avant, cette comparaison est faite à la main.",
    "", "## Les chantiers, les vagues, le repos, les réparations", ...progression().flatMap((x) => bloc(x, codes)),
    "", "## Ce qu’apporte chaque niveau", ...effets().flatMap((x) => bloc(x, codes)),
    "", "## Les petites choses", ...SURPRISES.flatMap((x) => bloc([x.texte, ...AUTRES.map((l) => l.surprises[x.id])], codes)),
    "", "## Les phrases du jeu", ...jeu().flatMap((x) => bloc(x, codes.slice(1)))].join("\n")}\n`;
}
