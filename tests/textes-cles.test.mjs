// Une clé de texte qui n'existe pas s'affiche telle quelle (« import.creer ») : chaque clé écrite en toutes lettres doit exister.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { TEXTES } = createRequire(import.meta.url)("../js/textes/fr.js");
const lire = (cle) => cle.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), TEXTES);
const FICHIERS = ["js/app", "js/ui"].flatMap((d) => readdirSync(new URL(`../${d}`, import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => `${d}/${f}`));

test("chaque clé de texte écrite dans le code existe dans js/textes/fr.js", () => {
  const manque = [];
  let lues = 0;
  for (const f of FICHIERS) {
    const code = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    // Les raccourcis d'un fichier : const T = (cle, v) => texte(`progres.${cle}`, v)
    const raccourcis = [...code.matchAll(/(?:const|,)\s*(\w+) = \((\w+)(?:, \w+(?: = \{\})?)?\) => (?:UI\.)?texte\(`([\w.]+)\.\$\{\2\}`/g)].map(([, nom, , groupe]) => [nom, `${groupe}.`]);
    for (const [nom, groupe] of [["texte", ""], ["UI\\.texte", ""], ...raccourcis])
      for (const [, cle] of code.matchAll(new RegExp(`(?<![\\w.])${nom}\\("([\\w.]+)"`, "g"))) { lues += 1; if (lire(groupe + cle) === undefined) manque.push(`${f} : ${groupe}${cle}`); }
  }
  assert.ok(lues > 300, `${lues} clés lues`);
  assert.deepEqual([...new Set(manque)], []);
});
