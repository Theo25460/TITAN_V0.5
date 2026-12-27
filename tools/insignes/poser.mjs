/* Met les dessins à plat des grades et des insignes dans le site et dans l'application, à partir de design/insignes/plats/.

     node tools/insignes/poser.mjs

   Écrit assets/insignes/plats.svg (une feuille de symboles, lue par js/app/crest.js), mobile/src/core/insignes.generated.ts et
   mobile/src/core/insigneImages.generated.ts, et copie dans mobile/assets/insigne/ les images en relief que l'application montre.
   Ces images viennent de tools/insignes/exporter.py. Rien de tout cela ne se modifie à la main : tests/insignes.test.mjs refait et compare. */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import regles from "../../js/core/insignes.js";

const racine = new URL("../../", import.meta.url);
const { CLES, GRADES, COULEURS } = regles;
/** Les dessins, dans l'ordre : les sept grades, puis les soixante-dix insignes. */
export const DESSINS = [...GRADES.map((g) => `grade-${g}`), ...CLES];
const lire = (nom) => readFileSync(new URL(`design/insignes/plats/${nom}.svg`, racine), "utf8");
const couleurs = (nom) => ({ ...COULEURS.commun, i: COULEURS.mondes[nom.split("-")[0]] || COULEURS.commun.i });

/** La longueur d'un contour fait de traits et d'arcs de cercle : react-native-svg ne connaît pas pathLength. */
function longueur(d) {
  let total = 0, x = 0, y = 0, debut = [0, 0], commande = "";
  const jetons = d.match(/[MLAZ]|-?(?:\d+\.?\d*|\.\d+)/g);
  for (let k = 0; k < jetons.length;) {
    if (/[MLAZ]/.test(jetons[k])) commande = jetons[k++];
    if (commande === "Z") { total += Math.hypot(debut[0] - x, debut[1] - y); [x, y] = debut; continue; }
    const n = jetons.slice(k, k + (commande === "A" ? 7 : 2)).map(Number), [x2, y2] = n.slice(-2), corde = Math.hypot(x2 - x, y2 - y);
    k += n.length;
    if (commande === "M") { debut = [x2, y2]; commande = "L"; }
    else if (commande === "A") { const angle = 2 * Math.asin(Math.min(1, corde / (2 * n[0]))); total += n[0] * (n[3] ? 2 * Math.PI - angle : angle); }
    else total += corde;
    x = x2; y = y2;
  }
  return total;
}
const attributs = (texte) => Object.fromEntries([...texte.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)].map(([, nom, valeur]) => [nom, valeur]));
/** Un attribut par propriété, et des pointillés à la vraie longueur du contour. */
function propre({ style, pathLength, ...a }) {
  for (const regle of (style || "").split(";").filter(Boolean)) { const [nom, valeur] = regle.split(":"); a[nom.trim()] = valeur.trim(); }
  if (pathLength) {
    const pas = longueur(a.d) / Number(pathLength), mettre = (v) => v.split(/[\s,]+/).map((x) => String(Math.round(x * pas * 1000) / 1000)).join(" ");
    for (const nom of ["stroke-dasharray", "stroke-dashoffset"]) if (a[nom]) a[nom] = mettre(a[nom]);
  }
  return a;
}
/** L'arbre d'un dessin : [balise, attributs, enfants]. */
export function arbre(nom) {
  const pile = [["svg", {}, []]];
  for (const [, fin, balise, reste, seule] of lire(nom).matchAll(/<(\/?)(g|path|circle)\b([^>]*?)(\/?)>/g)) {
    if (fin) { pile.pop(); continue; }
    const element = [balise, propre(attributs(reste)), []];
    pile.at(-1)[2].push(element);
    if (!seule) pile.push(element);
  }
  if (pile.length !== 1 || !pile[0][2].length) throw new Error(`Dessin illisible : ${nom}`);
  return pile[0][2];
}

const enSvg = ([balise, a, enfants], c) => {
  const texte = Object.entries(a).map(([nom, valeur]) => ` ${nom}="${valeur.replace(/var\(--([iae]),[^)]*\)/, (_, k) => `var(--${k},${c[k]})`)}"`).join("");
  return `<${balise}${texte}${enfants.length ? `>${enfants.map((e) => enSvg(e, c)).join("")}</${balise}>` : "/>"}`;
};
export const feuille = () => `<svg xmlns="http://www.w3.org/2000/svg">\n${DESSINS.map((nom) => `<symbol id="${nom}" viewBox="0 0 24 24">${arbre(nom).map((e) => enSvg(e, couleurs(nom))).join("")}</symbol>`).join("\n")}\n</svg>\n`;

/** Dans l'application, un dessin à plat ne sert qu'en petit : les balises du Carnet, les quêtes, un titre d'expédition. */
export const PETITS = CLES.filter((c) => /^(?:aube|marees|forge|aurores)-|^(?:semaine|mois|expedition)$/.test(c));
const enProps = ([balise, a, enfants]) => {
  const props = Object.fromEntries(Object.entries(a).map(([nom, valeur]) => [nom.replace(/-([a-z])/g, (_, l) => l.toUpperCase()), valeur.replace(/var\(--([iae]),[^)]*\)/, "$1")]));
  return enfants.length ? [balise, props, enfants.map(enProps)] : [balise, props];
};
export const module_ = () => `/* Généré par tools/insignes/poser.mjs depuis design/insignes/plats/. Ne pas modifier à la main.
   Une couleur est une lettre : i le dessin, a l'accent, e l'encre du signe. */
export type Trait = readonly [balise: "g" | "path" | "circle", props: Record<string, string>, enfants?: readonly Trait[]];
export const PLATS: Record<string, readonly Trait[]> = ${JSON.stringify(Object.fromEntries(PETITS.map((nom) => [nom, arbre(nom).map(enProps)])))};
`;

/** Les images de l'application : toutes en 256 px ; en 512 px les grades et les insignes d'aventure, que le Carnet et la balise montrent en grand. */
export const IMAGES = [...DESSINS.map((nom) => `${nom}-256`), ...DESSINS.filter((nom) => /^(?:grade|aube|marees|forge|aurores)-/.test(nom)).map((nom) => `${nom}-512`)];
export const images = () => {
  const table = (cote) => IMAGES.filter((x) => x.endsWith(`-${cote}`)).map((x) => `  "${x.slice(0, -4)}": require("../../assets/insigne/${x}.webp"),`).join("\n");
  return `/* Généré par tools/insignes/poser.mjs. Ne pas modifier à la main. */
/* eslint-disable @typescript-eslint/no-require-imports */
export const PETITES: Record<string, number> = {\n${table(256)}\n};
export const GRANDES: Record<string, number> = {\n${table(512)}\n};
`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(new URL("assets/insignes/", racine), { recursive: true });
  writeFileSync(new URL("assets/insignes/plats.svg", racine), feuille());
  writeFileSync(new URL("mobile/src/core/insignes.generated.ts", racine), module_());
  writeFileSync(new URL("mobile/src/core/insigneImages.generated.ts", racine), images());
  mkdirSync(new URL("mobile/assets/insigne/", racine), { recursive: true });
  for (const x of IMAGES) copyFileSync(new URL(`assets/insignes/${x}.webp`, racine), new URL(`mobile/assets/insigne/${x}.webp`, racine));
  console.log(`${DESSINS.length} dessins à plat, ${PETITS.length} dans l'application, avec ${IMAGES.length} images`);
}
