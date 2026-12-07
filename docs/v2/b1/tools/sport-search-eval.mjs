// B1 — évaluation de la recherche de sports sur le catalogue réel (260 sports).
// Compare la recherche livrée (TitanSports.search, js/core/sports.js) à la proposition B1
// (même classement + tolérance d'une faute de frappe sur les mots de 5 lettres et plus + requêtes à plusieurs mots).
// Aucune modification du produit : la proposition vit ici et dans le prototype, B2 décidera de l'implémenter.
// Usage : node docs/v2/b1/tools/sport-search-eval.mjs [--json out.json]
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
globalThis.TITAN_SPORTS_SNAPSHOT = require("../../../../js/core/sports-catalog.js");
const S = require("../../../../js/core/sports.js");
S.ensure();
const all = S.all();

// Proposition B1 (référence pour B2) ------------------------------------------------------
function dl1(a, b) { // distance d'édition ≤ 1 (substitution, insertion, suppression, transposition)
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
export function searchB1(query, { limit = 12 } = {}) {
  const base = S.search(query, { limit: 400 });
  const seen = new Map(base.map((r) => [r.id, r]));
  const q = S.norm(query);
  if (!q) return [];
  const qWords = q.split(" ").filter(Boolean);
  for (const s of all) {
    if (seen.has(s.id)) continue;
    const words = [S.norm(s.label), ...S.aliasesOf(s.id).map(S.norm)].join(" ").split(" ").filter(Boolean);
    // chaque mot de la requête doit retrouver un mot du sport : préfixe, ou une faute si le mot fait 5 lettres ou plus
    const ok = qWords.every((w) => words.some((x) => x.startsWith(w) || (w.length >= 5 && (dl1(w, x) || dl1(w, x.slice(0, w.length))))));
    if (ok) seen.set(s.id, { id: s.id, label: s.label, family: s.family, form: s.form, score: 30, fuzzy: true });
  }
  return [...seen.values()].sort((a, b) => b.score - a.score || a.label.localeCompare(b.label, "fr")).slice(0, limit);
}

const QUERIES = [
  ["course", "courante"], ["courir", "verbe"], ["vélo", "accent"], ["velo", "sans accent"], ["VTT", "sigle"],
  ["muscu", "abréviation"], ["salle", "lieu"], ["escalade", "famille"], ["bloc", "alias"], ["natation", "courante"],
  ["nage", "synonyme"], ["padel", "courante"], ["paddle", "homonyme"], ["badminton", "non-GPS"], ["badmington", "faute fréquente"],
  ["pétanque", "rare"], ["curling", "rare"], ["kite", "abréviation rare"], ["sumo", "rare"], ["hockey", "plusieurs variantes"],
  ["foot", "abréviation"], ["football americain", "deux mots sans accent"], ["aviron", "courante"], ["rameur", "appareil"],
  ["zumba", "rare"], ["crossfit", "marque"], ["pilate", "faute (singulier)"], ["marathon", "épreuve"], ["ski de fond", "trois mots"],
  ["roller", "rare"], ["équitation", "accent"], ["cheval", "synonyme"], ["plongée", "rare"], ["apnée", "rare"],
  ["jiu jitsu", "variante"], ["bjj", "sigle"], ["tir à l'arc", "apostrophe"], ["parapente", "rare"], ["orientation", "partiel"],
  ["triathlon", "multisport"], ["natatoin", "faute (inversion)"], ["xyzzy", "aucun résultat attendu"],
];
const rows = QUERIES.map(([q, kind]) => {
  const cur = S.search(q, { limit: 12 });
  const b1 = searchB1(q, { limit: 12 });
  return { q, kind, current: cur.length, currentTop: cur.slice(0, 3).map((r) => r.label), b1: b1.length, b1Top: b1.slice(0, 3).map((r) => r.label + (r.fuzzy ? "*" : "")) };
});
const families = all.reduce((m, s) => ((m[s.family] = (m[s.family] || 0) + 1), m), {});
const forms = all.reduce((m, s) => ((m[s.form] = (m[s.form] || 0) + 1), m), {});
console.log(`Catalogue : ${all.length} sports`, families, forms);
console.log("| Requête | Type | Résultats actuels | 3 premiers (actuel) | Résultats B1 | 3 premiers (B1, * = faute tolérée) |");
console.log("|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.q} | ${r.kind} | ${r.current} | ${r.currentTop.join(", ") || "—"} | ${r.b1} | ${r.b1Top.join(", ") || "—"} |`);
const zeroCur = rows.filter((r) => !r.current && r.q !== "xyzzy").map((r) => r.q);
const zeroB1 = rows.filter((r) => !r.b1 && r.q !== "xyzzy").map((r) => r.q);
console.log(`\nSans résultat (hors « xyzzy ») — actuel : ${zeroCur.join(", ") || "aucune"} ; B1 : ${zeroB1.join(", ") || "aucune"}`);
const i = process.argv.indexOf("--json");
if (i > 0) writeFileSync(process.argv[i + 1], JSON.stringify({ total: all.length, families, forms, rows }, null, 1));
