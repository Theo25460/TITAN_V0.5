// F28 : la copie publiée des scripts et des feuilles perd ses commentaires, et rien d'autre. Si un seul mot changeait de place ou de
// forme, le site publié ne serait plus celui que les autres essais ont relu.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { allegerFeuille, allegerScript, mots, outilPresent } from "../tools/lib/alleger.mjs";

const RACINE = new URL("..", import.meta.url).pathname;
const fichiers = (dossier, fin) => readdirSync(`${RACINE}${dossier}`, { recursive: true }).filter((f) => f.endsWith(fin) && !f.startsWith("vendor")).map((f) => `${dossier}/${f}`).sort();

test("chaque script du site garde ses mots, leur ordre et ses fins de ligne utiles", () => {
  assert.ok(outilPresent, "TypeScript est installé avec les outils du dépôt");
  const scripts = fichiers("js", ".js");
  assert.ok(scripts.length > 200, `${scripts.length} scripts lus`);
  let avant = 0, apres = 0;
  for (const nom of scripts) {
    const source = readFileSync(RACINE + nom, "utf8"), legere = allegerScript(source, nom);
    const suite = (texte) => { let fin = 0; return mots(texte, nom).map(([a, b]) => { const saut = /[\n\r\u2028\u2029]/.test(texte.slice(fin, a)) && fin > 0; fin = b; return (saut ? "↵" : "") + texte.slice(a, b); }); };
    const a = suite(source), b = suite(legere), ecart = a.findIndex((m, i) => m !== b[i]);
    assert.ok(ecart === -1 && a.length === b.length, `${nom} : « ${a[ecart]} » devient « ${b[ecart]} » (mot ${ecart})`);
    avant += source.length; apres += legere.length;
  }
  assert.ok(apres < avant * 0.9, `${avant} octets deviennent ${apres}`);
});

test("les pièges du langage : chaînes, gabarits, expressions régulières, signes qui se colleraient", () => {
  const cas = [
    ['const a = "/* pas un commentaire */"; // un vrai', 'const a="/* pas un commentaire */";\n'],
    ["const r = /[/*]\\/\\/x/g, d = a / b; /* fin */", "const r=/[/*]\\/\\/x/g,d=a/ b;\n"],
    ["const g = `  // ${ a /* ici */ + b }\n   /* là */`;", "const g=`  // ${a+b}\n   /* là */`;\n"],
    ["x = a + +b - -c;", "x=a+ +b- -c;\n"],
    ["x = a ? .5 : 1 ;", "x=a? .5:1;\n"],
    ["return_ = typeof x in y;", "return_=typeof x in y;\n"],
    ["const f = () => {\n  // le retour à la ligne finit l'instruction\n  return\n  1\n}", "const f=()=>{\nreturn\n1\n}\n"],
    ["/** @type {number} */ (n).toFixed()", "(n).toFixed()\n"],
  ];
  for (const [source, attendu] of cas) assert.equal(allegerScript(source), attendu);
});

test("une feuille de style ne perd que ses commentaires et ses retraits", () => {
  const cas = [
    ["/* titre */\n.a  .b { color : red } /* fin */\n\n\n  .c{}", ".a  .b { color : red }\n.c{}"],
    ['.a::before { content: "/* gardé */"; }', '.a::before { content: "/* gardé */"; }'],
    [".a/* collé */.b{}", ".a/**/.b{}"],
    [".a /* entouré */ .b{}", ".a  .b{}"],
    [".a{background:url(data:image/svg+xml,/*x*/)}", ".a{background:url(data:image/svg+xml,/*x*/)}"],
    [".a::after{content:\"x\\\n   y\"}", ".a::after{content:\"x\\\n   y\"}"],
  ];
  for (const [source, attendu] of cas) assert.equal(allegerFeuille(source), attendu);
});
