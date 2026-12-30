// Emballe le jeu du village (tools/grand-jeu/village, une version acceptée de la branche du jeu, reprise sans la modifier) pour le site et l'application.
//   node tools/build-village-jeu.mjs           écrit village/ et mobile/assets/village/
//   node tools/build-village-jeu.mjs --check   refuse une différence (lancé par tests/village-jeu.test.mjs)
// Il en sort un programme, une feuille de style, une page, un paquet de base et des lots. Le programme ne demande jamais rien au réseau : la page qui le
// porte lui donne le paquet de base, puis chaque lot dont il dit avoir besoin (village/pont.js). Le lien avec l'état de TITAN est tools/village/liaison-jeu.mjs.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { emballer } from "./grand-jeu/memoire/arbre/emballer.mjs";

const RACINE = fileURLToPath(new URL("../", import.meta.url)), JEU = "tools/grand-jeu/", V = `${JEU}village/`, C = `${JEU}chapitre-1/`;
const lire = (f) => readFileSync(join(RACINE, f)), dit = (f) => lire(f).toString("utf8"), la = (f) => existsSync(join(RACINE, f));
const ENTREE = "tools/village/liaison-jeu.mjs", MAIN = `${V}jeu/main.mjs`;

/** Un remplacement attendu une seule fois : une version du jeu qui n'a plus cette forme arrête la fabrication au lieu de passer sans effet. */
function changer(texte, avant, apres, quoi) {
  if (texte.split(avant).length !== 2) throw new Error(`${quoi} : forme attendue introuvable, ou présente plusieurs fois`);
  return texte.replace(avant, () => apres);
}
/** Le décodeur de textures écrivait des fonctions à partir d'un texte, ce que notre règle de sécurité refuse. Même travail, sans texte exécuté. */
const sansTexteExecute = (t) => changer(changer(t, "let[args,invokerFnBody]=createJsInvoker(argTypes,isClassMethodFunc,returns,isAsync);args.push(invokerFnBody);var invokerFn=newFunc(Function,args)(...closureArgs);",
  `if(isAsync)throw new Error("async");var invokerFn=function(...a){if(a.length!==argCount-2)throwBindingError("function "+humanName+" called with "+a.length+" arguments, expected "+(argCount-2));var pile=needsDestructorStack?[]:null,soi=isClassMethodFunc?argTypes[1]["toWireType"](pile,this):null,fils=a.map((x,i)=>argTypes[i+2]["toWireType"](pile,x));var rv=isClassMethodFunc?cppInvokerFunc(cppTargetFunc,soi,...fils):cppInvokerFunc(cppTargetFunc,...fils);if(needsDestructorStack)runDestructors(pile);else for(var i=isClassMethodFunc?1:2;i<argTypes.length;++i)if(argTypes[i].destructorFunction!==null)argTypes[i].destructorFunction(i===1?soi:fils[i-2]);if(returns)return argTypes[0]["fromWireType"](rv)};`,
  "décodeur de textures"),
  t.slice(t.indexOf("var functionBody=`return function (obj, func, destructorsRef, args) {"), t.indexOf("var functionName=`methodCaller<(")),
  "var invokerFunction=function(obj,func,destructorsRef,args){var a=kind===0?[obj]:[],ou=args;for(var i=0;i<argCount;++i){a.push(types[i].readValueFromPointer(ou));ou+=types[i].argPackAdvance}var rv=kind===1?new func(...a):func.call(...a);if(!retType.isVoid)return emval_returnValue(retType,destructorsRef,rv)};",
  "décodeur de textures, appels");

/** Une bibliothèque déjà compacte se reprend telle quelle : la réécrire l'allongeait de 139 Ko. Seule sa dernière ligne change : « export{a as B}; ». */
function compacte(t) {
  const m = /\bexport\{([^{}]+)\};?\s*(\/\*![\s\S]*\*\/)?\s*$/.exec(t);
  if (!m || /(?:^|[;}\n])\s*(?:import|export)\b/.test(t.slice(0, m.index).replace(/^\/\*[\s\S]*?\*\//, ""))) return null;
  return `${t.slice(0, m.index)}${m[1].split(",").map((x) => { const [ici, la = ici] = x.trim().split(/\s+as\s+/); return `exports.${la}=${ici}`; }).join(";")};\n${m[2] || ""}\n`;
}
/** Les phrases anglaises et allemandes s'appuient sur les règles pour des noms, des phases et des nombres en lettres. Le jeu n'a pas à porter les règles : il
    reçoit ces mots déjà lus. Un mot demandé et absent d'ici arrête la fabrication. */
async function motsLus() {
  const L = `${JEU}phrases/langues/village/`, prendre = (f) => import(pathToFileURL(join(RACINE, f))), { PHASES } = await prendre(`${JEU}progression/regles.mjs`), out = {};
  out[`${L}noms.mjs`] = { NOMS: JSON.stringify((await prendre(`${L}noms.mjs`)).NOMS) };
  out[`${L}calcul.mjs`] = { rangPhase: `(p) => ${JSON.stringify(PHASES)}.indexOf(p)` };
  for (const l of ["en", "de"]) { const m = await prendre(`${L}${l}/progression.mjs`); out[`${L}${l}/progression.mjs`] = { NOMS: JSON.stringify(m.NOMS), PHASES: JSON.stringify(m.PHASES) }; for (const k of ["den", "dem"]) if (m[k]) out[`${L}${l}/progression.mjs`][k] = `(id) => (${JSON.stringify(Object.fromEntries(Object.keys(m.NOMS).map((id) => [id, m[k](id)])))})[id]`; }
  out[`${JEU}economie/regles.mjs`] = { nombre: "(j) => Math.round(Date.parse(j) / 864e5)" };
  return out;
}
/** Le retrait des lignes ne sert à personne une fois emballé : plus de cent kilooctets que l'application relisait à chaque ouverture. Ce qui est écrit dans un texte (`…`) ne bouge pas. */
function sansRetrait(js) {
  const textes = [], voir = (n) => { if (ts.isTemplateLiteralToken(n)) textes.push([n.getStart(source), n.end]); ts.forEachChild(n, voir); }, source = ts.createSourceFile("x.js", js, ts.ScriptTarget.ES2022, false, ts.ScriptKind.JS);
  voir(source);
  return js.replace(/^[ \t]+/gm, (blanc, ou) => (textes.some(([de, a]) => ou > de && ou < a) ? blanc : ""));
}
/** Chaque source devient une fonction. Les adresses de fichiers deviennent des noms du paquet : « titan://jeu/… » ne mène nulle part. */
async function programme(base, lots) {
  const faits = new Map(), enCours = new Set(), mots = await motsLus();
  const prendre = (f) => {
    if (faits.has(f) || enCours.has(f)) return; // des fichiers du jeu s'appellent en rond : sans danger tant qu'ils s'éveillent dans son ordre à lui (« dans l'ordre », plus bas)
    enCours.add(f);
    if (mots[f]) { faits.set(f, `D[${JSON.stringify(f.replace(JEU, ""))}] = function (exports) {\n${Object.entries(mots[f]).map(([k, v]) => `exports.${k} = ${v};`).join("\n")}\n};\n`); return; }
    let t = dit(f);
    for (const [, noms, de] of t.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*"(\.[^"]+)"/g)) { const x = mots[posix.join(posix.dirname(f), de)]; for (const k of x ? noms.split(",").map((q) => q.trim().split(/\s+as\s+/)[0]).filter(Boolean) : []) if (!(k in x)) throw new Error(`${f} : « ${k} » manque dans motsLus()`); }
    // Les images des fiches voyagent dans le paquet : le lien les donne au jeu (tools/village/liaison-jeu.mjs).
    if (f === `${V}jeu/textes.mjs`) t = t.replace(/(export const vignette = \(n, niveau, etat = ""\) => )(`donnees\/vignette-.*?\.webp`);/, (_, a, b) => `${a}window.TitanVignette(${b});`);
    if (f === `${V}jeu/interface.mjs`) t = changer(t, "const imagePiege = (n) => `donnees/vignette-piege-${n}.webp`;", "const imagePiege = (n) => window.TitanVignette(`donnees/vignette-piege-${n}.webp`);", "les images des pièges");
    t = t.replaceAll("import.meta.url", JSON.stringify(`titan://jeu/${f.replace(JEU, "")}`));
    const js = (f.includes("/lib/") && compacte(t)) || sansRetrait(ts.transpileModule(t, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, removeComments: !f.includes("/lib/") }, fileName: f.replace(/\.mjs$/, ".js") }).outputText)
      .replace(/\brequire\("(\.[^"]+)"\)/g, (_, de) => { const x = posix.join(posix.dirname(f), de); prendre(x); return `prendre(${JSON.stringify(x.replace(JEU, ""))})`; });
    if (/\brequire\(|\bimport\s*\(/.test(js)) throw new Error(`${f} : un import n'a pas été repris`);
    faits.set(f, `D[${JSON.stringify(f.replace(JEU, ""))}] = ${f === MAIN ? "async " : ""}function (exports) {\n${js}};\n`);
  };
  prendre(ENTREE);
  prendre(MAIN);
  const ordre = [...dit(MAIN).matchAll(/\bfrom\s*"(\.[^"]+)"/g)].map((m) => posix.join(posix.dirname(MAIN), m[1]).replace(JEU, ""));
  return `/* TITAN : le jeu du village. PRODUIT par tools/build-village-jeu.mjs : ne pas modifier ici. Licences : licenses/village.txt */
(function () {
"use strict";
const D = {}, M = {}, PAQUET = new Map();
const prendre = (nom) => { if (!M[nom]) { M[nom] = { exports: {} }; D[nom](M[nom].exports); } return M[nom].exports; };
// Les lots : { nom: [octets, fichiers…] }. Un fichier qui n'est pas dans la base attend son lot, que la page apporte.
const LOTS = ${JSON.stringify(Object.fromEntries(Object.entries(lots).map(([n, l]) => [n, [l.octets.length, ...l.fichiers]])))};
// Tout ce que le jeu « télécharge » lui est donné : ce nom cache celui du navigateur, et la règle de sécurité ferme le réseau en plus.
const reserve = { chercher: null };
const fetch = async (q) => { const f = String(q.url || q).replace("titan://jeu/", ""); if (!PAQUET.has(f)) await reserve.chercher?.(f); const b = PAQUET.get(f); return b ? new Response(b, { status: 200 }) : (console.warn("absent du paquet :", String(q.url || q)), new Response(null, { status: 404 })); };
// Le jeu ne garde rien : la mémoire du village est celle du compte.
const localStorage = { getItem: () => null, setItem() {} };
${[...faits.values()].join("")}// Dans l'ordre du jeu, comme le navigateur le ferait à partir de main.mjs ; le lien vient ensuite.
for (const nom of ${JSON.stringify(ordre)}) prendre(nom);
prendre(${JSON.stringify(ENTREE)}).brancher({ paquet: PAQUET, base: ${base}, lots: LOTS, reserve, lancer: () => D[${JSON.stringify(MAIN.replace(JEU, ""))}]({}) });
})();
`;
}

/** Ce que le jeu lit, et rien d'autre : ni les sons d'attaque écartés, ni trois sons du premier chapitre dont le nom sert ici à autre chose. */
async function fichiers() {
  const code = readdirSync(join(RACINE, V, "jeu")).sort().map((f) => dit(`${V}jeu/${f}`)).join("\n"), out = {}, met = (f, corps = lire(f)) => { out[f.replace(JEU, "")] = corps; };
  const { NOMS } = await import(pathToFileURL(join(RACINE, V, "jeu/textes.mjs")));
  // « feuillage » est l'ancienne image des arbres : le jeu lit « houppier » à sa place, et ne la demande plus jamais.
  if (/: "feuillage"/.test(code)) throw new Error("le jeu demande de nouveau feuillage.ktx2");
  for (const f of readdirSync(join(RACINE, V, "donnees")).sort()) if (/\.(?:glb|ktx2|json|bin|webp)$/.test(f) && f !== "feuillage.ktx2") met(`${V}donnees/${f}`);
  for (const n of [...Object.keys(NOMS), "renard"].sort()) for (const e of [".glb", ".ktx2", "-r.ktx2"]) if (la(`${V}donnees/gens/${n}${e}`)) met(`${V}donnees/gens/${n}${e}`);
  for (const f of readdirSync(join(RACINE, V, "donnees/monstres")).sort()) met(`${V}donnees/monstres/${f}`);
  met(`${V}sons-attaque/sons.json`);
  met(`${V}sons-attaque/LICENCES.txt`); // il suit les sons partout, dans l'application comprise
  for (const f of Object.values(JSON.parse(dit(`${V}sons-attaque/sons.json`)).familles)) for (const n of f.propositions[f.defaut]) met(`${V}sons-attaque/${n}.mp3`);
  for (const n of [...new Set([...code.matchAll(/["'`]1:([a-z0-9-]+)["'`]/g)].map((m) => m[1]))].sort()) for (const e of [".ktx2", ".glb"]) if (la(`${C}donnees/${n}${e}`)) met(`${C}donnees/${n}${e}`);
  met(`${C}lib/basis_transcoder.js`, Buffer.from(sansTexteExecute(dit(`${C}lib/basis_transcoder.js`))));
  met(`${C}lib/basis_transcoder.wasm`);
  const sons = JSON.parse(dit(`${C}sons/sons.json`)), fonds = code.match(/const FONDS = (\{[^}]+\})/)[1];
  met(`${C}sons/sons.json`);
  for (const [n, s] of Object.entries(sons)) if (s?.fichier && !["vent", "bec", "cloche"].includes(n) && code.includes(`"${n}"`) || new RegExp(`\\b${n}:`).test(fonds)) met(`${C}sons/${s.fichier}`);
  return out;
}
/** Le lot d'un fichier, ou "" : la base, ce que le jeu demande pour ouvrir un village neuf, et rien de plus. Le reste arrive ensuite, ou quand il sert : les images
    des fiches, les sons (au premier appui), chaque bâtiment, un habitant de plus, ce qui est abîmé, l'arbre qui grandit, la forge et ses pièges, une attaque. */
const NEUF = ["isaure", "joren"], DEBOUT = ["puits", "arbre"]; // l'eau est revenue avant le premier jour : le puits est là dès l'ouverture
function lotDe(f) {
  const de = (re) => f.match(re), nom = (b) => (b === "taniere" ? "renard" : b);
  let m;
  if (/\/(?:monstres|sons-attaque)\//.test(f)) return "attaque";
  if (/\/donnees\/(?:pieges|vignette-piege-)/.test(f)) return "pieges";
  if ((m = de(/\/gens\/([a-z]+)/))) return NEUF.includes(m[1]) ? "" : `gens-${m[1]}`;
  if ((m = de(/\/donnees\/arbre-([2-9])\b/))) return `arbre-${m[1]}`;
  if ((m = de(/\/donnees\/([a-z]+)-(\d)-degats\.glb$/))) return `${nom(m[1])}-${m[2]}-abime`;
  if ((m = de(/\/vignette-([a-z]+)(?:-(\d))?-(?:abime|bord)\.webp$/))) return `${m[1]}-${m[2] || 1}-abime`;
  if ((m = de(/\/donnees\/([a-z]+)-([2-9])\.glb$/) || de(/\/vignette-([a-z]+)-(\d)\.webp$/))) return `${nom(m[1])}-${m[2]}`;
  if (/\/vignette-[a-z]+\.webp$/.test(f)) return "fiches-1";
  if (/chapitre-1\/sons\//.test(f)) return "sons-1";
  if ((m = de(/\/donnees\/([a-z]+)-(?:1|ailes)\.glb$/)) && !DEBOUT.includes(m[1])) return `${nom(m[1])}-1`;
  return "";
}
/** { base, lots: { nom: { octets, fichiers } } }. */
function ranger(liste) {
  const par = {};
  for (const [f, b] of Object.entries(liste)) (par[lotDe(f)] ||= {})[f] = b;
  const { "": base, ...lots } = par;
  return { base: paquet(base), lots: Object.fromEntries(Object.keys(lots).sort().map((n) => [n, { octets: paquet(lots[n]), fichiers: Object.keys(lots[n]) }])) };
}
/** Le paquet : la longueur du sommaire (quatre octets), le sommaire { nom: [début, taille] }, puis les fichiers bout à bout. */
function paquet(liste) {
  let ou = 0;
  const sommaire = Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(liste).map(([n, b]) => { const place = [ou, b.length]; ou += b.length; return [n, place]; })))), tete = Buffer.alloc(4);
  tete.writeUInt32LE(sommaire.length);
  return Buffer.concat([tete, sommaire, ...Object.values(liste)]);
}

const places = (o) => { let ou = 0; return Object.fromEntries(Object.entries(o).map(([n, b]) => [n, [(ou += b.length) - b.length, b.length]])); };
const empreinte = (t) => `'sha256-${createHash("sha256").update(t).digest("base64")}'`;
/** Ce dont le jeu a besoin et que « default-src 'none' » refuse : décoder ses formes et ses textures (WebAssembly, dans un fil à part). Aucun réseau. */
const BESOINS = "img-src data:; font-src data:; worker-src blob:; connect-src 'none'";
export async function tout() {
  const page = dit(`${V}index.html`), corps = page.match(/<body>([\s\S]*)<\/body>/)[1], { base, lots } = ranger(await fichiers()), pont = dit("village/pont.js"), arbre = emballer(), jeu = `${arbre.js}\n${await programme(base.length, lots)}`;
  let style = page.match(/<style>([\s\S]*?)<\/style>/)[1].trim().replace(/url\((donnees\/polices\/[\w-]+\.ttf)\)/g, (_, f) => `url(data:font/ttf;base64,${lire(V + f).toString("base64")})`);
  // L'arbre à souvenirs s'écrit dans la police du site : le cadre n'a aucun réseau, elle voyage dedans.
  const archivo = `@font-face { font-family: Archivo; font-weight: 100 900; font-stretch: 62% 125%; src: url(data:font/woff2;base64,${lire("css/fonts/archivo-latin-variable.woff2").toString("base64")}); }`;
  style = `/* PRODUIT par tools/build-village-jeu.mjs. */\n${style}\n${dit("tools/village/liaison-jeu.css")}\n${archivo}\n${arbre.css}`;
  if (/url\((?!data:)/.test(style)) throw new Error("une adresse reste dans le style");
  const dedans = changer(corps, '<script type="module" src="jeu/main.mjs"></script>', "", "index.html").trim();
  // La première barre est celle du jeu : tout est déjà reçu quand il démarre. Celle que l'on voit suit les données.
  const barres = changer(dedans, "<u><i></i></u>", "<u hidden><i></i></u><u><i data-recu></i></u>", "la barre de chargement");
  if (/<script|(?:src|href)=/.test(barres)) throw new Error("index.html : un fichier n'a pas été repris");
  const html = (tete, fin) => `<!doctype html>\n<html lang="fr">\n  <head>\n    <meta charset="utf-8" />\n${tete}    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n    <meta name="robots" content="noindex, nofollow" />\n    <meta name="description" content="Le jeu du village de TITAN, montré dans l’onglet Aventure." />\n    <title>Le village de TITAN</title>\n${fin}  </head>\n  <body>${barres}`;
  const scripts = [pont, jeu];
  if ([style, ...scripts].some((t) => /<\/(?:script|style)/i.test(t))) throw new Error("une fin de balise dans un fichier du jeu");
  const regle = `default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'wasm-unsafe-eval' ${scripts.map(empreinte).join(" ")}; style-src ${empreinte(style)}; ${BESOINS}`;
  return {
    "village/index.html": `${html("", `    <link rel="stylesheet" href="jeu.css" />\n    <script src="pont.js" defer></script>\n    <script src="jeu.js" defer></script>\n`)}</body>\n</html>\n`,
    "village/jeu.css": style, "village/jeu.js": jeu, "village/donnees.bin": base,
    ...Object.fromEntries(Object.entries(lots).map(([n, l]) => [`village/lots/${n}.bin`, l.octets])),
    "mobile/assets/village/jeu.html": `${html(`    <meta http-equiv="Content-Security-Policy" content="${regle}" />\n`, `<style>${style}</style>\n`)}\n${scripts.map((t) => `<script>${t}</script>`).join("\n")}\n</body>\n</html>\n`,
    // Dans l'application, un seul fichier, base et lots bout à bout, et la place de chacun : [début, taille].
    "mobile/assets/village/donnees.bin": Buffer.concat([base, ...Object.values(lots).map((l) => l.octets)]),
    "mobile/assets/village/lots.json": `${JSON.stringify(places({ base, ...Object.fromEntries(Object.entries(lots).map(([n, l]) => [n, l.octets])) }), null, 1)}\n`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const faux = [], produits = await tout(), attendus = new Set(Object.keys(produits));
  for (const [f, corps] of Object.entries(produits)) {
    if (process.argv.includes("--check")) { if (!la(f) || !lire(f).equals(Buffer.from(corps))) faux.push(f); continue; }
    mkdirSync(dirname(join(RACINE, f)), { recursive: true });
    writeFileSync(join(RACINE, f), corps);
    if (!f.includes("/lots/")) console.log(f, `${(Buffer.byteLength(corps) / 1024).toFixed(0)} Ko`);
  }
  // Un lot que le jeu n'a plus : il ne reste pas derrière.
  for (const f of la("village/lots") ? readdirSync(join(RACINE, "village/lots")) : []) if (!attendus.has(`village/lots/${f}`)) { if (process.argv.includes("--check")) faux.push(`village/lots/${f}`); else rmSync(join(RACINE, "village/lots", f)); }
  if (faux.length) { console.error(`Plus à jour : ${faux.join(", ")}. Lancer node tools/build-village-jeu.mjs`); process.exit(1); }
}
