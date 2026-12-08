#!/usr/bin/env node
// C2 — language coverage report and human review export.
//   node scripts/i18n-report.mjs            → docs/i18n/COVERAGE.md + docs/i18n/review-en.csv + docs/i18n/review-de.csv
//   node scripts/i18n-report.mjs --check    → exit 1 if a key is missing in en/de (CI guard; the compiler checks it too)
// Reads the TypeScript catalogues through the TypeScript compiler (no build step), and scans src/ for French text still
// written in the code outside the catalogues (src/core/web, the website's business copies, is counted apart).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import vm from "node:vm";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(path.join(root, "package.json"));
const ts = require("typescript");
const msgDir = path.join(root, "src/i18n/messages");

function loadTs(file) {
  const src = fs.readFileSync(file, "utf8").replace(/^import .*$/gm, "");
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(js, { module, exports: module.exports, defineMessages: (d) => d });
  return module.exports.default ?? module.exports;
}

const domains = {};
for (const f of fs.readdirSync(msgDir).filter((f) => f.endsWith(".ts") && f !== "index.ts")) domains[f.replace(/\.ts$/, "")] = loadTs(path.join(msgDir, f));
const review = JSON.parse(fs.readFileSync(path.join(root, "src/i18n/review.json"), "utf8"));
const sports = loadTs(path.join(root, "src/i18n/sports.ts"));

const rows = [];
let missing = 0;
for (const [name, d] of Object.entries(domains)) {
  const keys = Object.keys(d.fr);
  const miss = { en: keys.filter((k) => d.en[k] === undefined).length, de: keys.filter((k) => d.de[k] === undefined).length };
  missing += miss.en + miss.de;
  const reviewed = { en: keys.filter((k) => review[k]?.en === "relu").length, de: keys.filter((k) => review[k]?.de === "relu").length };
  const words = keys.reduce((n, k) => n + JSON.stringify(d.fr[k]).split(/\s+/).length, 0);
  rows.push({ name, keys: keys.length, words, miss, reviewed });
}

// French left in the code (outside catalogues): string literals and JSX text with French letters or common French words.
const FRENCH = /[éèêàâçôûùîï]|\b(?:le|la|les|des|une|ton|ta|tes|pour|avec|sans|dans|séance|compte)\b/i;
const leftovers = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!["i18n", "web"].includes(e.name)) walk(p); continue; }
    if (!/\.(ts|tsx)$/.test(e.name)) continue;
    const lines = fs.readFileSync(p, "utf8").split("\n");
    lines.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
      if (/^\s*(\*|\/\*|\/\/|import )/.test(line)) return;
      const lits = [...code.matchAll(/"([^"\\]{3,})"|`([^`]{3,})`|>([^<>{}]{3,})</g)].map((m) => m[1] ?? m[2] ?? m[3]).filter((s) => FRENCH.test(s) && /\s/.test(s.trim()) && !/^[\w./:-]+$/.test(s));
      for (const s of lits) leftovers.push({ file: path.relative(root, p), line: i + 1, text: s.trim().slice(0, 90) });
    });
  }
}
walk(path.join(root, "src"));
const byFile = {};
for (const l of leftovers) byFile[l.file] = (byFile[l.file] ?? 0) + 1;

if (process.argv.includes("--check")) {
  console.log(`missing translations: ${missing}`);
  process.exit(missing ? 1 : 0);
}

const out = path.join(root, "docs/i18n");
fs.mkdirSync(out, { recursive: true });
const csv = (s) => `"${String(s).replace(/"/g, '""')}"`;
for (const lang of ["en", "de"]) {
  const lines = ["key;fr;" + lang + ";status"];
  for (const d of Object.values(domains))
    for (const k of Object.keys(d.fr)) {
      const f = d.fr[k], t = d[lang][k];
      const show = (m) => (typeof m === "string" ? m : Object.entries(m ?? {}).map(([c, v]) => `${c}: ${v}`).join(" | "));
      lines.push([k, show(f), show(t), review[k]?.[lang] === "relu" ? "relu par un humain" : "généré, non relu"].map(csv).join(";"));
    }
  for (const [id, name] of Object.entries(sports.SPORT_NAMES[lang])) lines.push([`sport.${id}`, id, name, review[`sport.${id}`]?.[lang] === "relu" ? "relu par un humain" : "généré, non relu"].map(csv).join(";"));
  fs.writeFileSync(path.join(out, `review-${lang}.csv`), lines.join("\n") + "\n");
}

const total = rows.reduce((a, r) => ({ keys: a.keys + r.keys, words: a.words + r.words, en: a.en + r.reviewed.en, de: a.de + r.reviewed.de }), { keys: 0, words: 0, en: 0, de: 0 });
const md = [
  "# Couverture des langues de l'app mobile (généré par `npm run i18n:report`)",
  "",
  `Clés : ${total.keys} (≈ ${total.words} mots français) · noms de sports : ${Object.keys(sports.SPORT_NAMES.en).length} EN / ${Object.keys(sports.SPORT_NAMES.de).length} DE · traductions manquantes : ${missing}.`,
  `Relecture humaine : EN ${total.en}/${total.keys}, DE ${total.de}/${total.keys} (registre \`src/i18n/review.json\`). Tout le reste est **généré, non relu**.`,
  "",
  "| Domaine | Clés | Mots FR | Manquantes EN | Manquantes DE | Relues EN | Relues DE |",
  "|---|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.name} | ${r.keys} | ${r.words} | ${r.miss.en} | ${r.miss.de} | ${r.reviewed.en} | ${r.reviewed.de} |`),
  "",
  `## Texte français restant dans le code (hors catalogues, hors \`src/core/web\`) : ${leftovers.length} occurrences probables`,
  "",
  "Détection heuristique (littéraux avec lettres ou mots français) : peut contenir des faux positifs (identifiants, commentaires",
  "sur une ligne de code, valeurs envoyées au serveur). Par fichier :",
  "",
  "| Fichier | Occurrences |",
  "|---|---|",
  ...Object.entries(byFile).sort((a, b) => b[1] - a[1]).map(([f, n]) => `| \`${f}\` | ${n} |`),
  "",
  "Détail : `docs/i18n/leftovers.json`. Textes métier du site (`src/core/web`) : non comptés ici, voir le rapport C2.",
  "",
];
fs.writeFileSync(path.join(out, "COVERAGE.md"), md.join("\n"));
fs.writeFileSync(path.join(out, "leftovers.json"), JSON.stringify(leftovers, null, 1) + "\n");
console.log(`${total.keys} keys, ${missing} missing, ${leftovers.length} French literals left in code → docs/i18n/COVERAGE.md`);
