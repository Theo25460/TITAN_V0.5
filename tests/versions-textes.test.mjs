// F19 : le même pont, deux histoires. Un seul catalogue pour le site et l'application ; rien ne juge un choix, rien ne dit qui manque.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";
import { AUBE, Atlas } from "../tools/atlas/robot.mjs";

const D = createRequire(import.meta.url)("../js/core/deux-histoires.js"), langues = catalogue("versions"), atlas = catalogue("atlas"), RACINE = new URL("..", import.meta.url);

test("le site lit le français de l'application, sans copie faite à la main", () => {
  assert.equal(readFileSync(new URL(sortie("versions"), RACINE), "utf8"), contenu(langues.fr, "versions"), "lance « node tools/build-atlas-textes.mjs »");
});

test("chaque mot et chaque refus a son texte, et les trois langues ont les mêmes clés et les mêmes valeurs à remplir", () => {
  const voulues = [...D.MOTS.map((m) => `versions.mot.${m}`), ...["partie", "seul", "doucement", "autre"].map((r) => `versions.refus.${r}`)], trous = (t) => (t.match(/\{\w+\}/g) || []).sort();
  assert.deepEqual(Object.keys(langues.fr).filter((c) => /^versions\.(mot|refus)\./.test(c)).sort(), voulues.sort());
  for (const l of ["en", "de"]) {
    assert.deepEqual(Object.keys(langues[l]).sort(), Object.keys(langues.fr).sort(), l);
    for (const [c, t] of Object.entries(langues.fr)) assert.deepEqual(trous(langues[l][c]), trous(t), `${l} ${c}`);
  }
});

test("chaque version de chaque choix a ses textes dans les trois langues : une visite ne montre jamais une clé ni une accolade", () => {
  const etat = Atlas.nouveau(AUBE);
  for (const id of D.bifurcations(AUBE)) for (const o of D.options(AUBE, id)) {
    const r = D.recit(AUBE, etat, id, o);
    for (const l of ["fr", "en", "de"]) for (const c of [r.choix, ...r.lieu, ...(r.suite ? [r.suite] : []), ...(r.qui ? [`qui.${r.qui}`] : []), `lieu.${D.lieuDe(AUBE, id)}`]) { assert.ok(`atlas.${c}` in atlas[l], `${l} atlas.${c}`); assert.doesNotMatch(String(atlas[l][`atlas.${c}`]), /[{}]/, `${l} atlas.${c} : rien à remplir`); }
  }
});

test("aucun texte ne compte, ne classe, ne récompense, ne juge un choix ni ne dit qui n'a pas joué ou accepté", () => {
  for (const [l, interdits] of Object.entries({
    fr: /\bXP\b|crédit|point|gagn|récompens|vote|majorité|bon choix|mauvais|préfér|meilleur|pas encore|n’a pas (choisi|accepté|joué)|refus[ée]|en attente|reviens|dépêche/i,
    en: /\bXP\b|credit|point|reward|vote|majority|right choice|wrong|better|best|not yet|hasn’t|refused|declined|waiting|come back|hurry/i,
    de: /\bXP\b|Punkt|Belohnung|Abstimmung|Mehrheit|richtige Wahl|falsch|besser|beste|noch nicht|abgelehnt|wartet|komm zurück|beeil/i,
  })) for (const [c, t] of Object.entries(langues[l])) { assert.doesNotMatch(t, interdits, `${l} ${c}`); assert.doesNotMatch(t, /\d|[—–;]|!/, `${l} ${c}`); }
});

test("l'accord dit tout ce qu'il donne : quoi, quand, à qui plus tard, et comment l'arrêter", () => {
  for (const l of ["fr", "en", "de"]) for (const c of ["montrerAide", "regle.apres", "regle.membres", "regle.arret"]) assert.ok(langues[l][`versions.${c}`], `${l} ${c}`);
  const site = readFileSync(new URL("js/app/atlas-versions.js", RACINE), "utf8"), appli = readFileSync(new URL("mobile/src/screens/atlas/Versions.tsx", RACINE), "utf8");
  for (const c of ["montrerAide", "regle.apres", "regle.membres", "regle.arret", "visite"]) for (const [ou, code] of [["site", site], ["application", appli]]) assert.ok(code.includes(`"${c}"`), `${ou} : ${c}`);
});
