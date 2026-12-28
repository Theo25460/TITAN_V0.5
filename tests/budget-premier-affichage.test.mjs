// F28 : ce qu'une page fait télécharger avant de pouvoir servir. Le temps dépend du téléphone et du réseau ; le poids et le nombre de
// fichiers ne dépendent que de nous. Un essai sur des millisecondes tombe au hasard, celui-ci non.
// Un plafond dépassé n'est pas une erreur en soi : c'est une question à se poser avant de publier. Le fichier est-il utile dès l'ouverture ?
// Peut-il n'arriver qu'au moment du geste, comme la carte ou la lecture d'un GPX ? Si oui, faire ainsi. Sinon, relever le plafond dans la
// même demande et dire pourquoi. Mesures et explications : docs/human-design-iii/F28-PREMIER-AFFICHAGE.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { brotliCompressSync, constants } from "node:zlib";
import { allegerFeuille, allegerScript } from "../tools/lib/alleger.mjs";

const RACINE = new URL("..", import.meta.url).pathname, lire = (f) => readFileSync(RACINE + f, "utf8");
/* page : [fichiers demandés par le HTML, scripts en Ko, styles en Ko], compressés comme sur le site. Environ 5 % au-dessus de la mesure. */
const PLAFONDS = {
  "index.html": [8, 6, 8],
  "login.html": [15, 91, 11],
  "suivi-velo.html": [10, 6, 8],
  "aujourdhui.html": [66, 428, 36],
  "training.html": [65, 457, 32],
  "adventure.html": [79, 451, 36],
  "journal.html": [83, 543, 34],
  "stats.html": [74, 461, 34],
  "profile.html": [63, 378, 34],
  "social.html": [77, 453, 35],
};
const pesees = new Map();
/** Le poids d'un fichier tel qu'il voyage : allégé par la construction, puis compressé. */
function poids(chemin) {
  if (!pesees.has(chemin)) {
    const source = lire(chemin), publie = chemin.includes("/vendor/") ? source : chemin.endsWith(".js") ? allegerScript(source, chemin) : allegerFeuille(source);
    pesees.set(chemin, brotliCompressSync(Buffer.from(publie), { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length);
  }
  return pesees.get(chemin);
}
const adresses = (html, motif) => [...new Set([...html.matchAll(motif)].map((m) => m[1]))];
function peser(page) {
  const html = lire(page).replace(/<template[\s\S]*?<\/template>/g, "");
  const scripts = adresses(html, /<script\b[^>]*\ssrc="\/(js\/[^"?]+)/g), feuilles = adresses(html, /<link\b[^>]*\shref="\/(css\/[^"?]+\.css)/g);
  const autres = adresses(html, /<link\b[^>]*rel="preload"[^>]*\shref="\/([^"?]+)/g);
  const ko = (liste) => Math.ceil(liste.reduce((s, f) => s + poids(f), 0) / 1024);
  return { fichiers: scripts.length + feuilles.length + autres.length, scripts: ko(scripts), styles: ko(feuilles) };
}

for (const [page, [fichiers, scripts, styles]] of Object.entries(PLAFONDS)) test(`${page} reste sous son plafond`, () => {
  const p = peser(page);
  assert.ok(p.fichiers <= fichiers, `${p.fichiers} fichiers, ${fichiers} au plus`);
  assert.ok(p.scripts <= scripts, `${p.scripts} Ko de scripts, ${scripts} au plus`);
  assert.ok(p.styles <= styles, `${p.styles} Ko de styles, ${styles} au plus`);
});

test("l'image de l'Accueil a une taille pour les téléphones, et la page comme son script la proposent", () => {
  const tailles = /-small\.webp 800w, \/assets\/renaissance\/[^ ]+-1200\.webp 1200w, \/assets\/renaissance\/[^ ]+\.webp 1600w/;
  for (const f of ["aujourdhui.html", "js/app/accueil.js"]) assert.match(lire(f), tailles, f);
  for (const monde of ["valley", "archipelago", "forge", "aurora"]) {
    const taille = (suffixe) => statSync(`${RACINE}assets/renaissance/${monde}${suffixe}.webp`).size;
    assert.ok(taille("-1200") < taille("") * 0.6, `${monde} : ${taille("-1200")} octets contre ${taille("")}`);
  }
});
