// Ce qu'on ne doit pas voir dans TITAN (docs/human-design-iii/INTERDITS.md), pour la part qui se vérifie sans regarder l'écran.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const dossier = (d, fin) => readdirSync(new URL(`../${d}`, import.meta.url)).filter((f) => f.endsWith(fin)).map((f) => `${d}/${f}`.replace("./", ""));
const plat = (html) => html.replace(/<(script|style|svg)\b[^]*?<\/\1>/g, " ").replace(/<[^>]+>/g, "|").replace(/&nbsp;|[\u00a0\u202f]/g, " ").replace(/\s+/g, " ");
/** Un catalogue de l'application contient trois langues : seul le français se relit ici. */
const francais = (f) => { const s = lire(f), fin = s.search(/\n\s*en:\s*\{/); return fin > 0 ? s.slice(0, fin) : s; };
const PAGES = dossier(".", ".html").map((f) => [f, plat(lire(f))]);
const TEXTES = [["js/textes/fr.js", lire("js/textes/fr.js")], ...dossier("mobile/src/i18n/messages", ".ts").map((f) => [f, francais(f)]), ...PAGES];
const trouver = (liste, regle) => liste.flatMap(([f, s]) => [...s.matchAll(regle)].map((m) => `${f} : ${m[0].trim().toLowerCase()}`)).sort();

test("aucun mot de publicité ni de rédacteur ; ce qui reste à corriger est compté, et ne peut que diminuer", () => {
  const MOTS = /honnête|toxique|sans se brûler|qui racontent|haptique|prends du recul|révolutionn|booste|sublime|libère ton|passe au niveau|propulse|en un clin d.œil/gi;
  // Corriger une ligne, puis la retirer d'ici. Ne jamais en ajouter.
  assert.deepEqual(trouver(TEXTES, MOTS), [
    "aventures-sportives.html : qui racontent", "aventures-sportives.html : qui racontent",
    "fonctionnalites.html : honnête",
    "index.html : toxique",
    "journal-course-a-pied.html : honnête", "journal-course-a-pied.html : sans se brûler",
    "js/textes/fr.js : prends du recul",
    "mobile/src/i18n/messages/profil.ts : prends du recul",
    "mobile/src/i18n/messages/settings.ts : haptique",
    "niveaux-et-xp.html : toxique", "niveaux-et-xp.html : toxique",
  ].sort());
});

test("aucun emoji dans un texte", () => {
  assert.deepEqual(trouver(TEXTES, /(?![©®™↔→↗])\p{Extended_Pictographic}/gu), []);
});

test("aucune flèche au bout d'un bouton ou d'un lien des pages publiques", () => {
  assert.deepEqual(trouver(PAGES, /[^|]{2,60} [→➜]\s*(?=\|)/g), []);
  for (const f of ["tools/build-public-site.mjs", "tools/build-public-docs.mjs"]) assert.doesNotMatch(lire(f), /icon\("arrow"\)\}\s*<\/a>/, f);
});

test("ni texte en dégradé, ni effet verre, ni texte lumineux dans la charte", () => {
  for (const f of dossier("css/titan", ".css")) {
    const css = lire(f);
    assert.doesNotMatch(css, /background-clip:\s*text/, f);
    assert.doesNotMatch(css, /backdrop-filter\s*:(?!\s*none)/, f);
    assert.doesNotMatch(css, /text-shadow\s*:(?!\s*none)/, f);
  }
});
