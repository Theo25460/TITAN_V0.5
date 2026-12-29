// F15 : « Pierre après pierre » parle avec un seul catalogue, sur le site comme dans l'application, et aucun mot ne compare ni ne désigne quelqu'un.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";

const K = createRequire(import.meta.url)("../js/core/cairn.js");
const RACINE = new URL("..", import.meta.url), langues = catalogue("cairn"), tous = (t) => (typeof t === "string" ? [t] : Object.values(t));
const lire = (f) => readFileSync(new URL(f, RACINE), "utf8");

test("le site lit le français de l'application, sans copie faite à la main", () => {
  assert.equal(lire(sortie("cairn")), contenu(langues.fr, "cairn"), "lance « node tools/build-atlas-textes.mjs »");
});

test("les trois langues ont les mêmes clés et les mêmes valeurs à remplir", () => {
  const trous = (t) => [...new Set(tous(t).flatMap((x) => x.match(/\{\w+\}/g) || []))].sort();
  for (const langue of ["en", "de"]) {
    assert.deepEqual(Object.keys(langues[langue]), Object.keys(langues.fr), langue);
    for (const [cle, t] of Object.entries(langues.fr)) {
      assert.equal(typeof langues[langue][cle], typeof t, `${langue} ${cle}`);
      assert.deepEqual(trous(langues[langue][cle]), trous(t), `${langue} ${cle}`);
    }
  }
});

test("chaque mot des règles et chaque refus du serveur a son texte, dans les trois langues", () => {
  const sql = lire("supabase/migrations/20270105320100_shared_cairn.sql"), refus = [...new Set([...sql.matchAll(/raise exception '(CAIRN_[A-Z_]+)'/g)].map((m) => m[1]))];
  assert.ok(refus.length >= 4, refus.join());
  for (const langue of ["fr", "en", "de"]) assert.deepEqual([...K.ETATS.map((e) => `etat.${e}`), ...refus.map((r) => `refus.${r}`)].filter((c) => !(`cairn.${c}` in langues[langue])), [], langue);
});

test("personne n'est comparé, pressé, ni montré du doigt ; aucun gain, aucun corps, aucun effort maximal demandé", () => {
  const non = {
    fr: /\bXP\b|crédit|calorie|\bpoids\b|maigr|silhouette|Élan|récompense|gagn|classement|\brang\b|premier|dernier\b|moins|pire|baisse|recul|perd|échou|raté|vite avant|dernière chance|expire|en retard|absent|manqu(e|ant)|tu n’as pas|à cause|record|dépasse/i,
    en: /\bXP\b|credit|calorie|\bweight\b|reward|\bwin|ranking|\brank\b|\bfirst\b|\blast\b|worse|less|fail|miss(ed|ing)|behind|late\b|beat|record/i,
    de: /\bXP\b|Kredit|Kalorie|Gewicht|Belohnung|gewinn|Rangliste|\bRang\b|erste[rsn]?\b|letzte\b|schlechter|weniger|verpasst|fehlt|verloren|Rekord/i,
  };
  // « Ta dernière mesure », « Aucun effort maximal n'est demandé » : ce que ces phrases disent rassure, elles sont relues ici une par une.
  for (const [langue, motif] of Object.entries(non)) for (const [cle, t] of Object.entries(langues[langue])) for (const x of tous(t)) assert.doesNotMatch(x, motif, `${langue} ${cle}`);
  for (const [cle, t] of Object.entries(langues.fr)) for (const x of tous(t)) assert.doesNotMatch(x, /[—–;]|!/, cle);
  assert.match(langues.fr["cairn.auRefuge"], /^Au refuge$/);
  assert.equal(langues.fr["cairn.etat.notee"], "Notée", "ni égalée ni améliorée, une première séance, une autre distance : le même mot");
});

test("l'écran écrit tous les mots de la même façon et garde l'ordre du serveur", () => {
  const code = lire("js/app/cairn.js"), css = lire("css/titan/cairn.css");
  assert.doesNotMatch(code, /\.sort\(/, "aucun tri à l'écran");
  assert.doesNotMatch(code, /data-(etat|mot|word)|class="[^"]*\$\{[^}]*word/, "aucune classe ne dépend du mot");
  assert.doesNotMatch(css, /amelioree|egalee|notee|--(succes|erreur|attention)/, "aucune couleur ne dit un résultat");
});
