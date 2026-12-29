// F20 : la chaîne, le dessin de la crête du plan. Il ne dit que ce que les semaines disent : la hauteur est un nombre de séances, le relief est
// fait, le trait est prévu, la neige est une semaine complète.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const { dessin, ENCRES } = createRequire(import.meta.url)("../js/core/chaine.js");

/** faits, restes : un nombre par semaine. ici : le rang de la semaine en cours, à partir de 0. */
const semaines = (prevus, faits, ici) => prevus.map((prevu, k) => {
  const etat = k < ici ? "passee" : k === ici ? "encours" : "avenir", fait = faits[k] || 0;
  return { n: k + 1, etat, prevu, fait, reste: etat === "passee" ? 0 : prevu - fait, complete: prevu > 0 && fait === prevu };
});
const DOUZE = semaines([3, 4, 4, 2, 4, 5, 5, 2, 5, 5, 3, 2], [3, 4, 3, 2, 4, 5, 2], 6);
const LARGEURS = [280, 320, 350, 680], neige = (d) => d.formes.filter((f) => f.plein === ENCRES[5]).length, sols = (d) => d.formes.filter((f) => f.plein === ENCRES[0]).length;
const traits = (d, quoi) => d.formes.filter((f) => f.trait === quoi && !f.pale).length;
const suite = (n, f) => Array.from({ length: n }, (_, k) => f(k));

test("une cime par semaine, dans l'ordre, à toutes les largeurs et de 2 à 26 semaines", () => {
  for (const w of LARGEURS) for (const n of [2, 4, 12, 24, 26]) {
    const d = dessin(semaines(suite(n, (k) => 2 + (k % 4)), suite(n, () => 2), Math.floor(n / 2)), w);
    assert.deepEqual(d.cimes.map((c) => c.n), suite(n, (k) => k + 1));
    d.cimes.forEach((c, k) => assert.ok(c.x > (d.cimes[k - 1]?.x ?? 0) && c.x < d.largeur, `${w}/${n} : ${c.n}`));
    assert.ok(d.cimes.every((c) => c.h > 0 && c.h < d.hauteur));
    for (const f of d.formes) assert.doesNotMatch(f.d, /NaN|undefined|Infinity|e-/, "des nombres simples");
  }
});

test("sur un grand écran, la chaîne s'aligne sur le texte", () => {
  for (const s of [DOUZE, semaines([5, 5, 5, 5], [5, 2], 1)]) {
    const xs = dessin(s, 680).formes.filter((f) => f.plein !== "fond").map((f) => Number(/^M(-?[\d.]+)/.exec(f.d)[1]));
    assert.ok(Math.min(...xs) > -12 && Math.max(...xs) < 692, `${Math.min(...xs)} ${Math.max(...xs)}`);
  }
});

test("chaque pente descend jusqu'au sol : aucune montagne coupée à sa base", () => {
  const points = (d) => { const sortie = []; let x = 0, y = 0; for (const [, c, a, b] of d.matchAll(/([Ml ]?)(-?[\d.]+)[ ,]?(-?[\d.]+)/g)) { if (c === "M") [x, y] = [+a, +b]; else { x += +a; y += +b; } sortie.push([x, y]); } return sortie; };
  for (const w of [280, 350, 680]) {
    const d = dessin(DOUZE, w);
    for (const f of d.formes.filter((f) => f.trait && !f.pale)) { const p = points(f.d); for (const bout of [p[0], p.at(-1)]) assert.ok(d.sol - bout[1] < 1.5, `${w} trait ${bout} sol ${d.sol}`); }
    // Le bord d'un relief : son point le plus à droite est au sol, à deux pas de dessin près.
    for (const f of d.formes.filter((f) => f.plein === ENCRES[0])) for (const cote of [Math.max, Math.min]) { const p = points(f.d.split("z")[0]), bord = cote(...p.map((q) => q[0])), haut = Math.min(...p.filter((q) => Math.abs(q[0] - bord) < 0.6).map((q) => q[1])); assert.ok(d.sol - haut < 5, `${w} relief ${d.sol - haut}`); }
  }
});

test("la hauteur suit le nombre de séances, et rien d'autre", () => {
  const { cimes } = dessin(DOUZE, 350), h = (n) => cimes[n - 1].h;
  assert.equal(h(2), h(5), "quatre séances valent quatre séances");
  assert.equal(h(1), h(3), "une semaine passée monte à ce qui est fait : trois sur quatre");
  assert.ok(h(6) > h(2) && h(2) > h(1) && h(1) > h(4));
  assert.equal(h(7), h(9), "le contour de la semaine en cours : deux faites et trois à venir");
  assert.equal(cimes[6].plein, h(4), "son relief : deux séances");
});

test("le relief est ce qui est fait, le trait ce qui est prévu", () => {
  const d = dessin(DOUZE, 350);
  assert.equal(sols(d), 7, "six semaines passées, et le début de la septième");
  assert.equal(traits(d, "ici"), 1);
  assert.equal(traits(d, "prevu"), 5);
});

test("la neige : les semaines complètes, une semaine allégée comme une grande", () => {
  assert.equal(neige(dessin(DOUZE, 350)), 5, "1, 2, 4, 5 et 6 ; pas la troisième");
  assert.equal(neige(dessin(semaines([5, 2, 5], [5, 2], 2), 350)), 2);
});

test("une semaine sans séance est un sol bas : ni trait, ni couleur, ni neige", () => {
  const d = dessin(semaines([3, 3, 3, 3], [3, 0, 3], 3), 350);
  assert.ok(d.cimes[1].h < 10);
  assert.equal(neige(d), 2);
  assert.ok(d.formes.every((f) => (f.plein ? f.plein === "fond" || ENCRES.includes(f.plein) : ["ici", "prevu"].includes(f.trait))), "aucune couleur d'alerte");
});

test("le premier jour tout est en trait ; après la fin plus rien ne l'est", () => {
  const debut = dessin(semaines([3, 4, 5], [], 0), 350), fin = dessin(semaines([3, 4, 5], [3, 4, 5], 9), 350), avant = dessin(semaines([3, 4, 5], [], -1), 350);
  assert.deepEqual([sols(debut), traits(debut, "ici"), traits(debut, "prevu")], [0, 1, 2]);
  assert.deepEqual([sols(fin), traits(fin, "ici"), traits(fin, "prevu"), neige(fin)], [3, 0, 0, 3]);
  assert.deepEqual([sols(avant), traits(avant, "ici"), traits(avant, "prevu")], [0, 0, 3]);
});

test("une séance de plus ne redessine pas les autres semaines", () => {
  const avant = dessin(DOUZE, 350), apres = dessin(semaines([3, 4, 4, 2, 4, 5, 5, 2, 5, 5, 3, 2], [3, 4, 3, 2, 4, 5, 3], 6), 350), d = new Set(avant.formes.map((f) => f.d));
  assert.ok(apres.formes.filter((f) => !d.has(f.d)).length <= 7, "seul le relief de la semaine en cours a changé");
});

test("les mêmes semaines donnent le même dessin, partout", () => {
  assert.deepEqual(dessin(DOUZE, 350), dessin(DOUZE, 350));
  const source = readFileSync(new URL("../js/core/chaine.js", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(source, /Math\.(?!abs|ceil|floor|round|imul|max|min|sqrt)\w+|\*\*/, "ni sinus ni puissance : leur dernier chiffre change d'un moteur à l'autre");
});

test("le dessin reste léger et rapide", () => {
  const debut = performance.now(), d = dessin(semaines(suite(26, () => 5), suite(26, () => 5), 26), 680), ms = performance.now() - debut;
  const poids = JSON.stringify(d.formes).length;
  assert.ok(poids < 400_000, `${poids} caractères`);
  assert.ok(ms < 1500, `${Math.round(ms)} ms`);
});
