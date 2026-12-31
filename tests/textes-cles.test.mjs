// Une clé de texte qui n'existe pas s'affiche telle quelle (« import.creer ») : chaque clé écrite en toutes lettres doit exister.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { TEXTES } = require("../js/textes/fr.js");
// N5 : les textes de l'Atlas sont dans leur propre fichier, demandé avec ses écrans.
TEXTES.atlas = require("../js/textes/atlas.js");
TEXTES.commune = require("../js/textes/commune.js");
TEXTES.cairn = require("../js/textes/cairn.js");
TEXTES.village = require("../js/textes/village.js");
// Le laboratoire (N7) a son propre fichier, chargé avec lui : ses clés se vérifient comme les autres.
TEXTES.laboratoire = require("../js/textes/laboratoire.js").TEXTES;
// La crête du plan (F20) aussi.
TEXTES.crete = require("../js/textes/crete.js");
TEXTES.convalescence = require("../js/textes/convalescence.js");
const lire = (cle) => cle.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), TEXTES);
const FICHIERS = ["js/app", "js/ui"].flatMap((d) => readdirSync(new URL(`../${d}`, import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => `${d}/${f}`));

test("chaque clé de texte écrite dans le code existe dans js/textes", () => {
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

// PLT-07 : les textes d'un écran refait vivent dans js/textes/fr.js, un fichier par langue. Ce qui est encore écrit dans le code est compté ici,
// fichier par fichier : le nombre ne peut que baisser, et un nouvel écran commence à zéro. Les noms de mesures (« Durée ») servent à la lecture
// des données, comme « Athlète », le nom d'attente du serveur (js/app/nom.js) ; la connexion (L9), Assistance, Consultations et les feuilles anciennes
// des Réglages passent dans le fichier des textes avec la seconde partie de L10.
const ENCORE = { "js/app/assistance.js": 40, "js/app/auth.js": 44, "js/app/clubs.js": 13, "js/app/communaute.js": 29, "js/app/consultations.js": 18, "js/app/cordee.js": 5, "js/app/fiche.js": 4, "js/app/moment.js": 13, "js/app/nom.js": 1,
  "js/app/notifications.js": 1, "js/app/prevoir-seance.js": 1, "js/app/reglages.js": 85, "js/app/seance-vues.js": 2, "js/app/shell-nav.js": 7, "js/app/statistiques.js": 2 };
test("PLT-07 : aucun texte écrit en dur dans un écran refait, hors de ceux déjà comptés", () => {
  const trop = [];
  let refaits = 0;
  for (const f of FICHIERS) {
    const brut = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    if (!/HUMAN DESIGN III|\bL\d\b|HD3|lot L/.test(brut.slice(0, 700))) continue;
    refaits += 1;
    const code = brut.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[\s;{}(),])\/\/[^\n]*/g, "$1");
    const textes = [...code.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map((m) => (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, " "))
      .filter((s) => /[àâçéèêëîïôûùœÀÉÈÊ’]/.test(s) || />[^<]*[A-Za-zÀ-ÿ]{3,} [a-zà-ÿ]{2,}[^<]*</.test(s) || /^[A-Z][a-z]+ [a-z]+ .*[.?!]$/.test(s));
    if (textes.length > (ENCORE[f] ?? 0)) trop.push(`${f} : ${textes.length} pour ${ENCORE[f] ?? 0} (${textes.slice(-2).map((s) => s.slice(0, 60)).join(" | ")})`);
  }
  assert.ok(refaits > 35, `${refaits} écrans refaits lus`);
  assert.deepEqual(trop, []);
});
