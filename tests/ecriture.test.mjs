// HUMAN DESIGN III, lot L0 : le vocabulaire, les douze mots par phrase, plus de volet ni de champ de choix natif. Les nouveaux fichiers
// partent de zéro. Les anciens ont un plafond (tests/fixtures/ecriture-plafonds.json) qui ne peut que descendre, jusqu'à zéro en L10.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BANNIES, nombres, NOUVEAUX, phrasesLongues, PLAFONDS, releve, textesDeLaPage, textesDuScript } from "../tools/ecriture.mjs";

const bilan = releve(), atteint = nombres(bilan);
const plafonds = JSON.parse(readFileSync(new URL(`../${PLAFONDS}`, import.meta.url), "utf8"));

test("le relevé voit les textes affichés et ignore le code", () => {
  const vus = textesDuScript('import x from "Le QG"; const a = { "Le QG": 1 }; // Le QG\nif (vue === "Guilde") ouvrir(`<a class="guilde" href="/guilde" aria-label="Ma guilde">Ta ${n} guilde</a>`, "sport-running", "data-guilde");');
  assert.deepEqual(vus, ["Ta {…} guilde", "Ma guilde"]);
  assert.deepEqual(textesDeLaPage('<head><title>QG</title></head><!-- QG --><p title="Le QG">Ouvre <b>le QG</b></p><script>"Le QG"</script>'), ["Ouvre le QG", "Le QG"]);
  const trouve = (t) => BANNIES.filter(([, re]) => { re.lastIndex = 0; return re.test(t); }).map(([m]) => m);
  assert.deepEqual(trouve("Reprends ton souffle, puis suis l’élan de la descente."), [], "les mots courants restent permis");
  assert.deepEqual(trouve("Écarts : 1, deux séances à trancher, 3 Élans"), ["à trancher", "écart", "Élan"]);
});

test("une phrase longue est comptée en mots, une valeur compte pour un", () => {
  assert.equal(phrasesLongues("Encore une course pour tracer ta première courbe. Elle compte aussi.").length, 0);
  assert.equal(phrasesLongues("Un deux trois quatre cinq six sept huit neuf dix onze douze.").length, 0);
  assert.equal(phrasesLongues("Un deux trois quatre cinq six sept huit neuf dix onze {…} : treize.").length, 1);
});

test("les nouveaux fichiers respectent tout, dès aujourd'hui", () => {
  assert.ok(NOUVEAUX.length >= 6);
  for (const f of NOUVEAUX) assert.deepEqual([f, bilan[f]], [f, { bannies: [], longues: [], volets: 0, choix: 0 }]);
});

test("les anciens fichiers ne font que s'améliorer", () => {
  const montees = [], baisses = [];
  for (const f of new Set([...Object.keys(atteint), ...Object.keys(plafonds)])) for (const k of ["bannies", "longues", "volets", "choix"]) {
    const n = atteint[f]?.[k] ?? 0, max = plafonds[f]?.[k] ?? 0;
    if (n > max) montees.push(`${f} · ${k} : ${n}, plafond ${max}${k === "bannies" ? ` (${[...new Set(bilan[f].bannies.map((b) => b.mot))].join(", ")})` : ""}`);
    if (n < max) baisses.push(`${f} · ${k} : ${n}, plafond ${max}`);
  }
  assert.deepEqual(montees, [], "un texte ou une forme refusés sont apparus");
  assert.deepEqual(baisses, [], "bravo : enregistre le progrès avec « node tools/ecriture.mjs --baisser »");
});

test("une liste de sports n'est pas une phrase, mais une vraie phrase cachée dedans est refusée", () => {
  const liste = "football futsal krav_maga judo boxing kickboxing karate taekwondo aikido bjj mma wrestling sambo sumo";
  const longues = (t) => textesDuScript(`const x = ${JSON.stringify(t)};`).flatMap(phrasesLongues).length;
  assert.equal(longues(liste), 0);
  for (const cachee of [`${liste} reviens`, `ton village attend ${liste}`, "tu dois revenir demain matin pour finir la course_du_jour avant que tout le village ne ferme", liste.replace("judo", "Judo")]) assert.equal(longues(cachee), 1, cachee);
});
