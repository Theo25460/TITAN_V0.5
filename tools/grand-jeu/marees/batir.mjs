// Dessine les tracés du plan de travail et écrit la région au format de tools/atlas-3d/donnees/aube.region.json.
//   node tools/grand-jeu/marees/batir.mjs             → écrit carte.traces et carte.eau dans atlas-marees.js, puis marees.region.json et la page à lire
//   node tools/grand-jeu/marees/batir.mjs --controle  → ne touche à rien, sort en erreur si un fichier n'est plus à jour
// Les places viennent du paquet, les noms de textes.mjs. Il manque « pano » : ces calques se tirent du relief des Lofoten, avec les outils de N11.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import TEXTES from "./textes.mjs";
import { page } from "./page.mjs";
const PACK = createRequire(import.meta.url)("./atlas-marees.js"), ici = (f) => new URL(f, import.meta.url);

/** Une courbe douce entre deux lieux. Le sens de la courbe dépend du nom du chemin : le même dessin à chaque lancement. */
function courbe(id, [x1, y1], [x2, y2], n) {
  const d = Math.hypot(x2 - x1, y2 - y1), signe = [...id].reduce((t, c) => t + c.charCodeAt(0), 0) % 2 ? 1 : -1, ecart = signe * Math.min(34, d * 0.12);
  const [cx, cy] = [(x1 + x2) / 2 - ((y2 - y1) / d) * ecart * 2, (y1 + y2) / 2 + ((x2 - x1) / d) * ecart * 2];
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [x1, y1].map((_, k) => Math.round((1 - t) ** 2 * [x1, y1][k] + 2 * t * (1 - t) * [cx, cy][k] + t * t * [x2, y2][k])); });
}
const points = (id, n) => { const c = PACK.chemins[id]; return courbe(id, PACK.carte.lieux[c.a], PACK.carte.lieux[c.b], n); };

export const traces = () => Object.fromEntries(Object.keys(PACK.chemins).map((id) => [id, points(id, 9)]));
/** Les morceaux de tracé posés sur l'eau : les trajets en canot, d'un bord à l'autre. */
export const eau = () => Object.fromEntries(Object.entries(PACK.chemins).filter(([, c]) => c.maree === "haute").map(([id]) => [id, [1, 8]]));

export function region() {
  const [L, H] = PACK.carte.taille, zones = {};
  const places = Object.entries(PACK.lieux).map(([id, l]) => {
    const [x, y] = PACK.carte.lieux[id], works = Object.entries(PACK.ouvrages).filter(([, o]) => o.lieu === id).map(([o, v]) => ({ id: o, name: TEXTES.ouvrage[o], cost: v.cout, ...(v.choix ? { choices: Object.keys(v.choix) } : {}) }));
    const [x0, y0] = [Math.max(0, x - 200), Math.max(0, y - 190)];
    zones[id] = [x0, y0, Math.min(L, x + 200) - x0, Math.min(H, y + 150) - y0];
    return { id, name: TEXTES.lieu[id], x, y, kind: l.type, ...(l.balise ? { beacon: TEXTES.lieu[id] } : {}), ...(works.length ? { works } : {}), ...(l.epreuve ? { trial: l.epreuve } : {}), ...(l.epreuveBasse ? { trialLow: l.epreuveBasse } : {}) };
  });
  const paths = Object.entries(PACK.chemins).map(([id, c]) => ({ id, a: c.a, b: c.b, cost: c.cout, ...(c.maree ? { tide: c.maree === "basse" ? "low" : "high" } : {}), pts: points(id, 25) }));
  return { id: PACK.id, version: PACK.version, name: TEXTES.carte.titre, size: PACK.carte.taille, start: PACK.depart, gate: PACK.porte, beaconsToOpen: PACK.balisesPorte, tide: { start: "low" }, places, paths, zones };
}
export const fichiers = () => {
  const source = readFileSync(ici("atlas-marees.js"), "utf8");
  return {
    "atlas-marees.js": source.replace(/^( {6})traces: .*$/m, (_, b) => `${b}traces: ${JSON.stringify(traces())},`).replace(/^( {6})eau: .*$/m, (_, b) => `${b}eau: ${JSON.stringify(eau())},`),
    "marees.region.json": `${JSON.stringify(region())}\n`,
    "../../../docs/human-design-iii/grand-jeu/histoire/05-textes-des-marees.md": page(),
  };
};

if (process.argv[1]?.endsWith("marees/batir.mjs")) {
  let vieux = 0;
  for (const [f, contenu] of Object.entries(fichiers())) {
    let avant = null;
    try { avant = readFileSync(ici(f), "utf8"); } catch { /* premier lancement */ }
    if (avant === contenu) continue;
    vieux++;
    if (process.argv.includes("--controle")) console.error(`${f} n'est plus à jour : node tools/grand-jeu/marees/batir.mjs`);
    else { writeFileSync(ici(f), contenu); console.log(`écrit : ${f}`); }
  }
  if (process.argv.includes("--controle") && vieux) process.exit(1);
}
