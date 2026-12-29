// Emballe le jeu du village (tools/grand-jeu/village, une version acceptée de la branche du jeu, reprise sans la modifier) pour le site et l'application.
//   node tools/build-village-jeu.mjs           écrit village/ et mobile/assets/village/
//   node tools/build-village-jeu.mjs --check   refuse une différence (lancé par tests/village-jeu.test.mjs)
// Il en sort un programme, une feuille de style, une page et un paquet de données. Le programme ne demande jamais rien au réseau : la page qui le
// porte lui donne le paquet, morceau par morceau (village/pont.js). Le lien avec l'état de TITAN est tools/village/liaison-jeu.mjs.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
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
/** Chaque source devient une fonction. Les adresses de fichiers deviennent des noms du paquet : « titan://jeu/… » ne mène nulle part. */
function programme() {
  const faits = new Map(), enCours = new Set();
  const prendre = (f) => {
    if (faits.has(f)) return;
    if (enCours.has(f)) throw new Error(`${f} : import en rond`);
    enCours.add(f);
    let t = dit(f);
    if (f === `${V}jeu/attaque.mjs`) t = changer(t, "OUVERTE = true", "OUVERTE = false", "l'ancienne attaque");
    t = t.replaceAll("import.meta.url", JSON.stringify(`titan://jeu/${f.replace(JEU, "")}`));
    const js = (f.includes("/lib/") && compacte(t)) || ts.transpileModule(t, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, removeComments: !f.includes("/lib/") }, fileName: f.replace(/\.mjs$/, ".js") }).outputText
      .replace(/\brequire\("(\.[^"]+)"\)/g, (_, de) => { const x = posix.join(posix.dirname(f), de); prendre(x); return `prendre(${JSON.stringify(x.replace(JEU, ""))})`; });
    if (/\brequire\(|\bimport\s*\(/.test(js)) throw new Error(`${f} : un import n'a pas été repris`);
    faits.set(f, `D[${JSON.stringify(f.replace(JEU, ""))}] = ${f === MAIN ? "async " : ""}function (exports) {\n${js}};\n`);
  };
  prendre(ENTREE);
  prendre(MAIN);
  return `/* TITAN : le jeu du village. PRODUIT par tools/build-village-jeu.mjs : ne pas modifier ici. Licences : licenses/village.txt */
(function () {
"use strict";
const D = {}, M = {}, PAQUET = new Map();
const prendre = (nom) => { if (!M[nom]) { M[nom] = { exports: {} }; D[nom](M[nom].exports); } return M[nom].exports; };
// Tout ce que le jeu « télécharge » est déjà ici : ce nom cache celui du navigateur, et la règle de sécurité ferme le réseau en plus.
const fetch = async (q) => { const b = PAQUET.get(String(q.url || q).replace("titan://jeu/", "")); return b ? new Response(b, { status: 200 }) : new Response(null, { status: 404 }); };
// Le jeu ne garde rien : la mémoire du village est celle du compte.
const localStorage = { getItem: () => null, setItem() {} };
${[...faits.values()].join("")}prendre(${JSON.stringify(ENTREE)}).brancher({ paquet: PAQUET, lancer: () => D[${JSON.stringify(MAIN.replace(JEU, ""))}]({}) });
})();
`;
}

/** Ce que le jeu lit, et rien d'autre : ni le héron tant que l'ancienne attaque est fermée, ni les habitants que le jeu ne nomme pas encore. */
async function fichiers() {
  const code = readdirSync(join(RACINE, V, "jeu")).sort().map((f) => dit(`${V}jeu/${f}`)).join("\n"), out = {}, met = (f, corps = lire(f)) => { out[f.replace(JEU, "")] = corps; };
  const { NOMS } = await import(pathToFileURL(join(RACINE, V, "jeu/textes.mjs")));
  for (const f of readdirSync(join(RACINE, V, "donnees")).sort()) if (/\.(?:glb|ktx2|json|bin|webp)$/.test(f)) met(`${V}donnees/${f}`);
  for (const n of Object.keys(NOMS).sort()) for (const e of [".glb", ".ktx2"]) met(`${V}donnees/gens/${n}${e}`);
  for (const n of [...new Set([...code.matchAll(/["'`]1:([a-z0-9-]+)["'`]/g)].map((m) => m[1]))].sort()) for (const e of [".ktx2", ".glb"]) if (la(`${C}donnees/${n}${e}`)) met(`${C}donnees/${n}${e}`);
  met(`${C}lib/basis_transcoder.js`, Buffer.from(sansTexteExecute(dit(`${C}lib/basis_transcoder.js`))));
  met(`${C}lib/basis_transcoder.wasm`);
  const sons = JSON.parse(dit(`${C}sons/sons.json`)), fonds = code.match(/const FONDS = (\{[^}]+\})/)[1];
  met(`${C}sons/sons.json`);
  for (const [n, s] of Object.entries(sons)) if (s?.fichier && !["vent", "bec"].includes(n) && code.includes(`"${n}"`) || new RegExp(`\\b${n}:`).test(fonds)) met(`${C}sons/${s.fichier}`);
  return out;
}
/** Le paquet : la longueur du sommaire (quatre octets), le sommaire { nom: [début, taille] }, puis les fichiers bout à bout. */
function paquet(liste) {
  let ou = 0;
  const sommaire = Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(liste).map(([n, b]) => { const place = [ou, b.length]; ou += b.length; return [n, place]; })))), tete = Buffer.alloc(4);
  tete.writeUInt32LE(sommaire.length);
  return Buffer.concat([tete, sommaire, ...Object.values(liste)]);
}

const empreinte = (t) => `'sha256-${createHash("sha256").update(t).digest("base64")}'`;
/** Ce dont le jeu a besoin et que « default-src 'none' » refuse : décoder ses formes et ses textures (WebAssembly, dans un fil à part). Aucun réseau. */
const BESOINS = "img-src data:; font-src data:; worker-src blob:; connect-src 'none'";
export async function tout() {
  const page = dit(`${V}index.html`), corps = page.match(/<body>([\s\S]*)<\/body>/)[1], donnees = paquet(await fichiers()), pont = dit("village/pont.js"), arbre = emballer(), jeu = `${arbre.js}\n${programme()}`;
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
    "village/jeu.css": style, "village/jeu.js": jeu, "village/donnees.bin": donnees,
    "mobile/assets/village/jeu.html": `${html(`    <meta http-equiv="Content-Security-Policy" content="${regle}" />\n`, `<style>${style}</style>\n`)}\n${scripts.map((t) => `<script>${t}</script>`).join("\n")}\n</body>\n</html>\n`,
    "mobile/assets/village/donnees.bin": donnees,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const faux = [];
  for (const [f, corps] of Object.entries(await tout())) {
    if (process.argv.includes("--check")) { if (!la(f) || !lire(f).equals(Buffer.from(corps))) faux.push(f); continue; }
    mkdirSync(dirname(join(RACINE, f)), { recursive: true });
    writeFileSync(join(RACINE, f), corps);
    console.log(f, `${(Buffer.byteLength(corps) / 1024).toFixed(0)} Ko`);
  }
  if (faux.length) { console.error(`Plus à jour : ${faux.join(", ")}. Lancer node tools/build-village-jeu.mjs`); process.exit(1); }
}
