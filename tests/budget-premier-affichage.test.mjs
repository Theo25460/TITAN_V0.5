// F28 : ce qu'une page fait télécharger avant de pouvoir servir. Le temps dépend du téléphone et du réseau ; le poids et le nombre de
// fichiers ne dépendent que de nous. Un essai sur des millisecondes tombe au hasard, celui-ci non.
// Un plafond dépassé n'est pas une erreur en soi : c'est une question à se poser avant de publier. Le fichier est-il utile dès l'ouverture ?
// Peut-il n'arriver qu'au moment du geste, comme la carte ou la lecture d'un GPX ? Si oui, faire ainsi. Sinon, relever le plafond dans la
// même demande et dire pourquoi. Mesures et explications : docs/human-design-iii/F28-PREMIER-AFFICHAGE.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { brotliCompressSync, constants } from "node:zlib";
import { allegerFeuille, allegerScript } from "../tools/lib/alleger.mjs";

const RACINE = new URL("..", import.meta.url).pathname, lire = (f) => readFileSync(RACINE + f, "utf8");
/* page : [fichiers demandés par le HTML, scripts en Ko, styles en Ko], compressés comme sur le site. Environ 5 % au-dessus de la mesure. */
// F39 : un à quatre Ko de styles de plus sur cinq pages (la séance racontée, sa carte), et un fichier de plus à la Communauté (le Fil qui
// continue). En échange, l'image peinte de l'Accueil, 75 à 300 Ko, n'est plus demandée.
// Préparation de la sortie : un fichier de plus à l'Accueil, js/avance.js (1,5 Ko). Il doit passer avant tous les autres pour envoyer les lectures du
// compte : sur un nouvel appareil, le compte se montre environ 1,5 seconde plus tôt. Les plafonds de poids ne bougent pas.
const PLAFONDS = {
  "index.html": [8, 6, 8],
  "login.html": [15, 91, 11],
  "suivi-velo.html": [10, 6, 8],
  "aujourdhui.html": [67, 428, 38],
  "training.html": [65, 457, 32],
  "adventure.html": [79, 451, 36],
  "journal.html": [83, 543, 38],
  "stats.html": [74, 461, 36],
  "profile.html": [63, 378, 36],
  "social.html": [78, 453, 36],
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

// F39 : la règle protégeait le poids de l'image peinte de l'Accueil. L'image est partie : la page n'en demande plus aucune à l'ouverture.
test("l'Accueil n'attend aucune grande image pour s'ouvrir", () => {
  for (const f of ["aujourdhui.html", "js/app/accueil.js"]) assert.doesNotMatch(lire(f), /assets\/renaissance\/[^"` ]+(?<!-xs)\.webp|assets\/atlas\/scenes\//, f);
});
