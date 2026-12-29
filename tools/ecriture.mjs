// Règles d'écriture et de forme de l'application (HUMAN DESIGN III, lot L0 ; docs/human-design-iii/09, « Vocabulaire » et « Écriture »).
// Compte, fichier par fichier : les expressions bannies, les phrases de plus de douze mots, les volets <details>, les champs <select>.
//   node tools/ecriture.mjs            → le relevé
//   node tools/ecriture.mjs --baisser  → abaisse les plafonds au niveau atteint (tests/fixtures/ecriture-plafonds.json) ; ne les remonte jamais
// Les nouveaux fichiers partent de zéro ; les anciens ont un plafond qui ne peut que descendre, lot après lot, jusqu'à zéro en L10.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const lire = (f) => readFileSync(RACINE + f, "utf8");
const dossier = (d, motif) => (existsSync(RACINE + d) ? readdirSync(RACINE + d).filter((f) => motif.test(f)).map((f) => `${d}/${f}`) : []);
export const PLAFONDS = "tests/fixtures/ecriture-plafonds.json";

/** Les expressions exactes de l'ordre de mission. Une majuscule compte quand le mot courant existe (« un souffle » reste permis). */
export const BANNIES = [
  ["QG", /(?<![\p{L}\d])QG(?![\p{L}\d])/gu], ["TITAN LIVE", /TITAN LIVE/g], ["Séance live", /séances? live(?!\p{L})/giu], ["TITAN DNA", /TITAN DNA/g],
  ["guilde", /(?<!\p{L})guildes?(?!\p{L})/giu], ["XP officiels", /XP officiels?/gi], ["balise prête", /balises? prêtes?(?!\p{L})/giu],
  ["admissible", /(?<!\p{L})admissibles?(?!\p{L})/giu], ["synchronisé", /(?<!\p{L})synchronisée?s?(?!\p{L})/giu], ["à trancher", /à trancher/gi],
  ["hors programme", /hors programme/gi], ["écart", /(?<!\p{L})écarts?(?!\p{L})/giu], ["préparatif", /(?<!\p{L})préparatifs?(?!\p{L})/giu],
  ["Souffle", /(?<!\p{L})Souffles?(?!\p{L})/gu], ["Élan", /(?<!\p{L})Élans?(?!\p{L})/gu], ["Écho", /(?<!\p{L})Échos?(?!\p{L})/gu],
  ["Voie d’effort", /voies? d[’']effort/gi], ["Observatoire", /(?<!\p{L})Observatoires?(?!\p{L})/gu],
];
/** « Élan » est revenu, pour l'Atlas seulement : nom confirmé par le propriétaire (tâche T7, mission N5). Ailleurs il reste refusé. */
export const PERMIS = { Élan: ["js/textes/atlas.js", "mobile/src/i18n/messages/atlas.ts"] };
export const MOTS_PAR_PHRASE = 12;

const LETTRE = /\p{L}/u;
/** Une liste d'identifiants de sports (« judo krav_maga ») n'est pas une phrase. Un seul mot qui n'est pas un sport du catalogue, et le texte se relit comme les autres. */
const SPORTS = new Set(createRequire(import.meta.url)("../js/core/sports-catalog.js").map((s) => s[0]));
export const listeDeSports = (t) => { const mots = t.trim().split(/\s+/); return mots.length > 1 && mots.every((m) => SPORTS.has(m)); };
/** Un texte affiché, pas un identifiant : « sport-running », « data-guilde » ou « /journal?id= » n'en sont pas, ni une liste de sports (« judo krav_maga »). */
const affiche = (t) => LETTRE.test(t) && !listeDeSports(t) && (/\s/.test(t.trim()) || /^[\p{Lu}\d«]/u.test(t.trim()) || /[à-ÿœ’]/i.test(t));
/** Le HTML écrit dans une chaîne : on garde ce qui se voit ou se lit (texte, aria-label, placeholder, title, alt). */
const sansBalises = (t) => {
  const dits = [...t.matchAll(/\s(?:aria-label|placeholder|title|alt)="([^"]*)"/g)].map((m) => m[1]);
  // Une chaîne peut commencer ou finir au milieu d'une balise : ces morceaux d'attributs ne s'affichent pas.
  return [...t.replace(/<!--[\s\S]*?-->/g, "").replace(/^[^<>]*?="[^<>]*>/, "\n").replace(/<\/?[a-z][^<>]*(?:>|$)/gi, (b) => (/^<\/?(?:b|strong|em|i|a|span|small|time|abbr)\b/i.test(b) ? " " : "\n")).split("\n"), ...dits];
};

/** Les textes d'un script : chaînes et gabarits, sans commentaires, sans imports, sans clés. {…} remplace une valeur. */
export function textesDuScript(source, nom = "x.js") {
  const arbre = ts.createSourceFile(nom, source, ts.ScriptTarget.Latest, true, /tsx?$/.test(nom) ? ts.ScriptKind.TSX : ts.ScriptKind.JS), textes = [];
  const visiter = (n) => {
    if (ts.isImportDeclaration(n)) return;
    if (ts.isStringLiteralLike(n)) {
      const parent = n.parent, cle = (ts.isPropertyAssignment(parent) && parent.name === n) || ts.isElementAccessExpression(parent) || ts.isCaseClause(parent)
        || (ts.isBinaryExpression(parent) && /^(===|!==|==|!=)$/.test(parent.operatorToken.getText(arbre)));
      if (!cle) textes.push(n.text);
      return;
    }
    if (ts.isTemplateExpression(n)) {
      textes.push([n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join("{…}"));
      for (const s of n.templateSpans) visiter(s.expression);
      return;
    }
    ts.forEachChild(n, visiter);
  };
  visiter(arbre);
  return textes.flatMap(sansBalises).map((t) => t.replace(/&nbsp;|&#160;/g, " ").replace(/\s+/g, " ").trim()).filter((t) => t && affiche(t));
}
export function textesDeLaPage(html) {
  return sansBalises(html.replace(/<(script|style|head|noscript)\b[\s\S]*?<\/\1>/gi, "\n")).map((t) => t.replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim()).filter((t) => t && affiche(t));
}

/** Les phrases trop longues d'un texte. Un mot porte une lettre ou un chiffre ; une valeur {…} compte pour un mot. */
export const phrasesLongues = (t) => t.split(/(?<=[.!?…])\s+(?=[\p{Lu}«\d{])|\n/u).filter((p) => p.split(/\s+/).filter((m) => /[\p{L}\d]|\{/u.test(m)).length > MOTS_PAR_PHRASE);

/* Les fichiers relevés. Exceptions de l'ordre de mission : les histoires, les pages publiques, admin.html. */
const PAGES = readdirSync(RACINE).filter((f) => f.endsWith(".html") && !["admin.html", "sys_core_override_99.html", "dynamic-page.html"].includes(f) && lire(f).includes("/js/app/shell.js"));
const SCRIPTS = [...dossier("js/app", /\.js$/), ...dossier("js/core", /\.js$/)].filter((f) => !/(adventure-chronicles|-worker)\.js$|js\/app\/(admin|public-)/.test(f));
const NATIF = dossier("mobile/src/i18n/messages", /^(?!index)\w+\.ts$/);
/** Les lettres des habitants sont des histoires : leurs phrases ont la longueur qu'il faut. Les mots refusés le restent. */
const HISTOIRES = ["js/core/village-lettres.js"];
/** Les nouveaux fichiers : zéro partout, dès aujourd'hui. */
export const NOUVEAUX = [...dossier("js/ui", /\.js$/), ...dossier("js/textes", /\.js$/), "mobile/src/i18n/messages/ui.ts"];

function francais(f, source) {
  if (!NATIF.includes(f)) return textesDuScript(source, f);
  // Un catalogue natif porte les trois langues : seul le français est relevé, sauf dans un nouveau fichier, court dans les trois.
  const arbre = ts.createSourceFile(f, source, ts.ScriptTarget.Latest, true), textes = [];
  const visiter = (n) => {
    if (!NOUVEAUX.includes(f) && ts.isPropertyAssignment(n) && /^(en|de)$/.test(n.name.getText(arbre))) return;
    if (ts.isPropertyAssignment(n) && ts.isStringLiteralLike(n.initializer)) textes.push(n.initializer.text);
    ts.forEachChild(n, visiter);
  };
  visiter(arbre);
  return textes;
}

export function releve() {
  const bilan = {};
  const compter = (f, textes, source) => {
    const bannies = textes.flatMap((t) => BANNIES.filter(([mot, re]) => { re.lastIndex = 0; return !PERMIS[mot]?.includes(f) && re.test(t); }).map(([mot]) => ({ mot, texte: t })));
    const longues = HISTOIRES.includes(f) ? [] : textes.flatMap(phrasesLongues);
    const volets = (source.match(/<details\b/g) || []).length, choix = (source.match(/<select\b/g) || []).length;
    bilan[f] = { bannies, longues, volets, choix };
  };
  for (const f of new Set([...SCRIPTS, ...NATIF, ...NOUVEAUX])) { const s = lire(f); compter(f, francais(f, s), NATIF.includes(f) ? "" : s); }
  for (const f of PAGES) { const s = lire(f); compter(f, textesDeLaPage(s), s); }
  return bilan;
}
export const nombres = (b) => Object.fromEntries(Object.entries(b).map(([f, v]) => [f, { bannies: v.bannies.length, longues: v.longues.length, volets: v.volets, choix: v.choix }]).filter(([, v]) => Object.values(v).some(Boolean)));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bilan = releve(), atteint = nombres(bilan);
  const total = Object.values(atteint).reduce((s, v) => { for (const k of Object.keys(v)) s[k] = (s[k] || 0) + v[k]; return s; }, {});
  if (process.argv.includes("--baisser")) {
    const avant = existsSync(RACINE + PLAFONDS) ? JSON.parse(lire(PLAFONDS)) : null, apres = {};
    for (const [f, v] of Object.entries(atteint)) apres[f] = Object.fromEntries(Object.entries(v).map(([k, n]) => [k, avant ? Math.min(n, avant[f]?.[k] ?? 0) : n]).filter(([, n]) => n));
    writeFileSync(RACINE + PLAFONDS, `${JSON.stringify(Object.fromEntries(Object.entries(apres).filter(([, v]) => Object.keys(v).length).sort()), null, 1)}\n`);
  }
  if (process.argv.includes("--detail")) for (const [f, v] of Object.entries(bilan)) for (const b of v.bannies) console.log(`${f} · ${b.mot} · ${b.texte.slice(0, 110)}`);
  console.log(`${Object.keys(bilan).length} fichiers relevés :`, total);
}
