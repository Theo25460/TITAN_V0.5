// regles-mortes.mjs [--ecrire] [--detail] [--par-page] [--liste fichier.json] feuille.css… : les règles d'une ancienne feuille que plus rien ne peut faire
// vivre (DES-05). Sans --ecrire, il compte seulement.
// Une règle est morte quand chacun de ses sélecteurs demande une classe, un identifiant ou un attribut data-* que ne contient AUCUNE page (source
// et construite, trois langues), AUCUN script de js/, même un script que plus aucune page ne charge, ni aucun outil de tools/. Avec --par-page, seules comptent les
// pages qui chargent la feuille et les scripts qu'elles peuvent atteindre : ce mode dit ce qu'il resterait à gagner, il ne sert pas à écrire.
// Le doute garde la règle :
//   - un mot trouvé n'importe où dans une page ou un script (commentaire et nom de variable compris) est vivant ;
//   - un nom que le code peut assembler (« is-${x} », "rang-" + n, `${x}-actif`) est vivant ; --detail les liste ;
//   - la valeur d'un attribut ne compte pas : [data-etat="refuse"] vit dès que data-etat existe quelque part ;
//   - :not() ne tue jamais ; une balise ne tue jamais ;
//   - dynamic-page.html écrit du HTML venu de la base (js/dynamic-page.js) : ses classes ne se lisent pas ici. Une feuille qu'elle charge n'est
//     donc pas touchée (icons, design-system, tracking, dynamic-page, fonts), sauf avec --sans-base.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const R = new URL("../../../", import.meta.url), lire = (f) => readFileSync(new URL(f, R), "utf8");
// postcss n'est pas une dépendance du site : il est installé avec l'application (mobile/node_modules).
const postcss = createRequire(new URL("mobile/package.json", R))("postcss");
const args = process.argv.slice(2), ecrire = args.includes("--ecrire") && !args.includes("--par-page"), detail = args.includes("--detail"), sortie = args.includes("--liste") ? args[args.indexOf("--liste") + 1] : null;
const feuilles = args.filter((a) => a.endsWith(".css"));

const tous = (dossier, fin) => readdirSync(new URL(dossier, R), { recursive: true }).map(String).filter((f) => fin.test(f)).map((f) => `${dossier}${f}`);
const pages = [...readdirSync(R).map(String).filter((f) => f.endsWith(".html") && !f.startsWith("sys_core_override")), ...tous("en/", /\.html$/), ...tous("de/", /\.html$/)];
// La source ET la page construite : la construction ajoute des scripts (ga4-consent.js) que la source ne nomme pas. Construire dist/ avant.
const textePage = new Map(pages.map((f) => [f, `${lire(f)}\n${lire(`dist/${f}`)}`])), texteScript = new Map(tous("js/", /\.js$/).map((f) => [f, lire(f)]));
const BASE = "dynamic-page.html", sansBase = args.includes("--sans-base"), PAR_PAGE = args.includes("--par-page");
const TOUT = [...textePage.values(), ...texteScript.values(), lire("sw.js"), ...tous("tools/", /\.(mjs|json|html)$/).map(lire)].join("\n");
/** Les fichiers js/ ou css/ nommés dans un texte, sous toutes les formes d'adresse, et par leur seul nom (« ./x.js » d'un module). */
const nommes = (t, dossier, ou) => [...ou.keys()].filter((f) => t.includes(f) || t.includes(`./${f.slice(dossier.length)}`));
/** Les feuilles demandées par une adresse entre guillemets ou dans url( : une phrase de commentaire qui cite une feuille ne la charge pas. */
const demandees = (t) => [...t.matchAll(/(?:["'`]|url\()(?:https?:\/\/[^/"'`]+)?(?:\/|(?:\.\.?\/)+)?(css\/[\w./-]+\.css)/g)].map((m) => m[1]).filter((f) => cssTextes.has(f));
const suite = new Map([...texteScript].map(([f, t]) => [f, nommes(t, "js/", texteScript)]));
const cssTextes = new Map(tous("css/", /\.css$/).map((f) => [f, lire(f)]));
const importe = new Map([...cssTextes].map(([f, t]) => [f, [...t.matchAll(/@import[^;]*?([\w./-]+\.css)/g)].map((m) => `css/${m[1].replace(/^\.?\//, "")}`)]));
/** Pages qui chargent la feuille (balise, import d'une autre feuille, ou script qui la nomme) et tout le texte qui peut y écrire un nom. */
function portee(feuille) {
  const chargent = pages.filter((p) => {
    const scripts = atteints(p), feuilles = new Set(demandees(textePage.get(p)));
    for (const s of scripts) for (const f of demandees(texteScript.get(s))) feuilles.add(f);
    for (const f of [...feuilles]) for (const i of importe.get(f) || []) feuilles.add(i);
    return feuilles.has(feuille);
  });
  if (!PAR_PAGE) return { chargent, corpus: TOUT };
  const scripts = new Set(chargent.flatMap((p) => [...atteints(p)]));
  return { chargent, corpus: [...chargent.map((p) => textePage.get(p)), ...[...scripts].map((f) => texteScript.get(f))].join("\n") };
}
const vus = new Map();
function atteints(p) {
  if (vus.has(p)) return vus.get(p);
  const file = nommes(textePage.get(p), "js/", texteScript), out = new Set(file);
  while (file.length) for (const f of suite.get(file.pop())) if (!out.has(f)) { out.add(f); file.push(f); }
  vus.set(p, out); return out;
}
let corpus = "", mots = new Set(), avant = new Set(), apres = new Set();
/** Tous les mots qu'un texte contient, tels quels et en minuscules (« ${rang.toLowerCase()} »), et les bouts qu'il colle. */
function apprendre(texte) {
  corpus = texte; mots = new Set(texte.match(/[A-Za-z_][\w-]*/g)); for (const m of [...mots]) mots.add(m.toLowerCase());
  avant = new Set([...texte.matchAll(/([A-Za-z_][\w-]*)(?:\$\{|["'`]\s*\+(?!\+))/g)].map((m) => m[1]));
  apres = new Set([...texte.matchAll(/(?:\}|\+\s*["'`])([\w-]*[A-Za-z_-][\w-]*)/g)].map((m) => m[1]));
}
/** Le code peut-il écrire ce nom en le collant ? Un début fini par un tiret, ou un début entier suivi d'un nombre ; une fin qui commence par un tiret. */
const assemble = (nom) => {
  for (let i = 1; i < nom.length; i++) {
    const a = nom.slice(0, i), b = nom.slice(i);
    if (avant.has(a) && (/[-_]$/.test(a) || /^\d+$/.test(b))) return `${a}\${…}`;
    if (apres.has(b) && /^[-_]/.test(b) && b.length > 2 && mots.has(a)) return `\${…}${b}`;
  }
  return null;
};
/** Morts à l'écran, mais un essai demande encore leur règle : elle reste tant que l'essai existe. */
const TENUS = new Map([["sn-favorite", "tests/css-tokens.test.mjs, EQ-018"]]);
const doutes = new Map(), morts = new Map();
const vivant = (nom) => {
  if (TENUS.has(nom)) return true;
  if (mots.has(nom) || mots.has(nom.replace(/-/g, "_")) || mots.has(chameau(nom))) return true;
  const a = assemble(nom);
  if (a) { doutes.set(nom, a); return true; }
  return false;
};
const chameau = (nom) => nom.replace(/^data-/, "").replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const attributVivant = (nom) => !nom.startsWith("data-") || vivant(nom);

/** Coupe aux virgules du premier niveau. */
function couper(s) {
  const morceaux = []; let n = 0, debut = 0, dans = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (dans) { if (c === dans) dans = ""; continue; }
    if (c === '"' || c === "'") dans = c;
    else if (c === "(" || c === "[") n++;
    else if (c === ")" || c === "]") n--;
    else if (c === "," && !n) { morceaux.push(s.slice(debut, i)); debut = i + 1; }
  }
  return [...morceaux, s.slice(debut)].map((x) => x.trim()).filter(Boolean);
}
/** Sort les fonctions « :nom(…) » d'un sélecteur : rend le reste et la liste des contenus. */
function fonctions(s) {
  let reste = "", i = 0; const f = [];
  while (i < s.length) {
    const m = /^:([\w-]+)\(/.exec(s.slice(i));
    if (!m) { reste += s[i++]; continue; }
    let n = 1, j = i + m[0].length;
    while (j < s.length && n) { if (s[j] === "(") n++; else if (s[j] === ")") n--; j++; }
    f.push([m[1], s.slice(i + m[0].length, j - 1)]); i = j;
  }
  return { reste, f };
}
/** Ce qui manque à un sélecteur pour pouvoir toucher un élément, ou null s'il peut vivre. */
function manque(selecteur) {
  const { reste, f } = fonctions(selecteur);
  for (const [nom, contenu] of f) {
    if (!["is", "where", "has", "matches", "-webkit-any"].includes(nom)) continue;
    const branches = couper(contenu).map(manque);
    if (branches.length && branches.every(Boolean)) return branches[0];
  }
  const nu = reste.replace(/"[^"]*"|'[^']*'/g, "");
  for (const m of nu.matchAll(/\[\s*([\w-]+)/g)) if (!attributVivant(m[1])) return `[${m[1]}]`;
  for (const m of nu.replace(/\[[^\]]*\]/g, "").matchAll(/([.#])((?:\\.|[\w-]|[^\x00-\x7f])+)/g)) { const nom = m[2].replace(/\\/g, ""); if (!vivant(nom)) return m[1] + nom; }
  return null;
}
const noeudMort = (n) => n.type === "atrule" && n.nodes && !n.nodes.some((x) => x.type !== "comment") && !["font-face", "layer", "property"].includes(n.name);

const bilan = {}, MORT = "@@mort@@", avantTout = new Map(cssTextes);
// Une règle retirée peut rendre inutile une variable d'une autre feuille : on repasse jusqu'à ce que rien ne bouge.
let bouge = true, premier = true;
while (bouge) { bouge = false; for (const feuille of feuilles) if (passer(feuille, premier)) bouge = true; premier = false; }
if (ecrire) for (const f of Object.keys(bilan)) writeFileSync(new URL(f, R), cssTextes.get(f));

function passer(feuille, dire) {
  const { chargent, corpus: texte } = portee(feuille), noms = new Set();
  if (!chargent.length) { if (dire) console.log(`${feuille} : ${Buffer.byteLength(lire(feuille))} octets, CHARGÉE PAR AUCUNE PAGE`); return false; }
  if (chargent.includes(BASE) && !sansBase) { if (dire) console.log(`${feuille} : ${Buffer.byteLength(lire(feuille))} octets, gardée telle quelle (chargée par ${BASE})`); return false; }
  apprendre(texte);
  const source = cssTextes.get(feuille), arbre = postcss.parse(source), retires = [];
  arbre.walkRules((r) => {
    if (/keyframes$/.test(r.parent?.name || "")) return;
    const liste = couper(r.selector), gardes = liste.filter((s) => { const m = manque(s); if (m) { morts.set(m, (morts.get(m) || 0) + 1); noms.add(m); retires.push(s); } return !m; });
    if (gardes.length === liste.length) return;
    if (gardes.length) { r.selector = gardes.join(`,${/,(\s*)/.exec(r.selector)[1]}`); return; }
    r.replaceWith(postcss.comment({ text: MORT }));
  });
  // Une animation que plus aucune feuille ni aucun script ne nomme.
  const autres = [...cssTextes].filter(([f]) => f !== feuille).map(([, t]) => t).join("\n");
  arbre.walkAtRules(/keyframes$/, (k) => {
    const nomme = new RegExp(`(?<![\\w-])${k.params.trim()}(?![\\w-])`);
    let ici = false; arbre.walkDecls(/^(-webkit-)?animation(-name)?$|^--/, (d) => { if (nomme.test(d.value)) ici = true; });
    if (ici || mots.has(k.params.trim()) || nomme.test(autres)) return;
    retires.push(`@keyframes ${k.params}`); k.replaceWith(postcss.comment({ text: MORT }));
  });
  // Une variable que plus rien ne lit.
  const reste = () => arbre.toString();
  let encore = true;
  while (encore) {
    encore = false; const ici = reste();
    arbre.walkDecls(/^--/, (d) => {
      const nom = d.prop, lu = new RegExp(`${nom}(?![\\w-])(?!\\s*:)`);
      if (corpus.includes(nom) || lu.test(ici) || lu.test(autres)) return;
      retires.push(`${d.parent.selector || ""} { ${nom} }`); const p = d.parent; d.replaceWith(postcss.comment({ text: MORT })); encore = true;
      if (!p.nodes.some((x) => x.type !== "comment")) p.replaceWith(postcss.comment({ text: MORT }));
    });
  }
  // Les blocs vidés, du plus profond au plus large, puis les titres de paragraphes dont tout le contenu est parti.
  let vide = true;
  while (vide) { vide = false; arbre.walkAtRules((a) => { if (noeudMort(a)) { vide = true; a.replaceWith(postcss.comment({ text: MORT })); } }); }
  // Un commentaire part avec ce qu'il annonce : tout ce qui le suit, jusqu'au commentaire suivant (au titre suivant pour un titre), est mort.
  const estMort = (n) => n.type === "comment" && n.text === MORT, titre = (n) => /^[-=]{3,}/.test(n.text);
  const ranger = (parent) => {
    parent.each((n) => { if (n.nodes) ranger(n); });
    const L = [...(parent.nodes || [])];
    for (let i = L.length - 1; i >= 0; i--) {
      if (L[i].type !== "comment" || estMort(L[i]) || (parent.type === "root" && !i)) continue;
      let j = i + 1; while (j < L.length && estMort(L[j])) j++;
      const suivant = L[j], seul = titre(L[i]) ? !suivant || (suivant.type === "comment" && titre(suivant)) : !suivant || suivant.type === "comment";
      if (j > i + 1 && seul) L[i].text = MORT;
    }
    for (const n of L) if (n.parent && estMort(n)) n.remove();
  };
  ranger(arbre);
  const neuf = `${arbre.toString().replace(/\n{3,}/g, "\n\n").trim()}\n`;
  const b = (bilan[feuille] ||= { pages: chargent.length, avant: Buffer.byteLength(avantTout.get(feuille)), retires: [], noms: [] });
  b.apres = Buffer.byteLength(retires.length ? neuf : source); b.retires.push(...retires); b.noms = [...new Set([...b.noms, ...noms])];
  if (retires.length) cssTextes.set(feuille, neuf);
  return retires.length > 0;
}
for (const [f, b] of Object.entries(bilan)) console.log(`${f} : ${b.avant} → ${b.apres} octets, ${b.retires.length} sélecteurs morts (${b.pages} pages)`);
if (detail) {
  console.log("\nCe qui n'existe plus :", [...morts].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} (${c})`).join(", "));
  console.log("\nGardé par doute, un nom que le code peut assembler :", [...doutes].map(([n, a]) => `${n} ← ${a}`).join(", "));
}
if (sortie) writeFileSync(sortie, JSON.stringify(Object.fromEntries(Object.entries(bilan).map(([f, b]) => [f, { retires: b.retires, noms: b.noms }])), null, 1));
