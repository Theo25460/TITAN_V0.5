// F41 : le tracé d'un ami (js/core/trace-amis.js). Un dessin sans lieu ni échelle, vérifié avant d'être montré ; et les mots d'un partage qui le montre,
// les mêmes que private.titan_trace_text_v1 : les exemples sont lus dans l'essai SQL, pour que les deux ne puissent pas s'éloigner.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const T = createRequire(import.meta.url)("../js/core/trace-amis.js");
const lu = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const COIN = { v: 1, w: 1000, h: 500, lines: [[0, 500, 1000, 500, 1000, 0, 167, 0]] };

test("un dessin du serveur devient un chemin, rien de plus", () => {
  assert.deepEqual(T.valide(COIN), COIN);
  assert.equal(T.chemin(COIN), "M0 500L1000 500 1000 0 167 0");
  assert.equal(T.chemin({ ...COIN, lines: [[0, 0, 10, 10], [500, 200, 600, 300]] }), "M0 0L10 10M500 200L600 300");
});

test("le cadre d'une image du Fil : le tracé au milieu, de l'air autour, à la même taille que dans l'image (js/core/image-seance.js)", () => {
  const I = createRequire(import.meta.url)("../js/core/image-seance.js"), L = 390, H = 160;
  for (const d of [COIN, { v: 1, w: 200, h: 1000, lines: [[0, 0, 200, 1000]] }, { v: 1, w: 1000, h: 1, lines: [[0, 0, 1000, 1]] }]) {
    const { boite, k } = T.cadre(d, L, H), [x, y, l, h] = boite.split(" ").map(Number);
    assert.ok(Math.abs(l / h - L / H) < .02 && x <= 0 && y <= 0, boite);
    const [a, b] = I.dessin({ sport: "running", trace: d }, { L, H }).formes[1].d.match(/^M([\d.]+) ([\d.]+)/).slice(1).map(Number);
    assert.ok(Math.abs((d.lines[0][0] - x) * k - a) < 1.5 && Math.abs((d.lines[0][1] - y) * k - b) < 1.5, boite);
  }
});
test("une forme inconnue, trop lourde ou qui déborde ne se dessine pas", () => {
  const non = (o, dit) => assert.equal(T.valide(o), null, dit);
  for (const x of [null, undefined, "x", [], {}]) non(x, JSON.stringify(x));
  non({ ...COIN, v: 2 }, "une version à venir");
  non({ ...COIN, lines: [] }, "aucune ligne");
  non({ ...COIN, lines: [[0, 0, 10]] }, "un nombre impair");
  non({ ...COIN, lines: [[0, 0]] }, "un seul point");
  non({ ...COIN, lines: [[0, 0, 1001, 0]] }, "hors du cadre");
  non({ ...COIN, lines: [[0, -1, 10, 0]] }, "sous zéro");
  non({ ...COIN, lines: [[0, 0.5, 10, 0]] }, "pas un entier");
  non({ ...COIN, lines: [[0, "0\"/><script>", 10, 0]] }, "pas un nombre");
  non({ ...COIN, w: 0 }, "un cadre vide");
  non({ ...COIN, w: 4000 }, "un cadre trop grand");
  non({ ...COIN, lines: [Array(242).fill(1)] }, "121 points");
  non({ ...COIN, lines: Array(21).fill([0, 0, 1, 1]) }, "21 lignes");
  assert.ok(T.valide({ ...COIN, lines: [Array(240).fill(1)] }), "120 points passent");
});

test("ce que le serveur ajouterait par erreur ne traverse pas", () => {
  assert.deepEqual(T.valide({ ...COIN, lat: 45.9, start: "08:12" }), COIN);
  assert.deepEqual(T.lire({ a: COIN, b: { v: 9 }, c: null }), { a: COIN });
  assert.deepEqual(T.lire(null), {});
  assert.deepEqual(T.lire([COIN]), {});
});

test("les mots d'un partage : les exemples de l'essai SQL", () => {
  const sql = lu("sql/tests/300_friend_traces.sql"), bloc = sql.slice(sql.indexOf("-- E. The words"), sql.indexOf("x(t, w) loop"));
  const ecrit = (s) => { const t = s.replace(/^E?'|'$/g, "").replace(/''/g, "'"); return s.startsWith("E") ? t.replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) : t; };
  const cas = [...bloc.matchAll(/\((E?'(?:[^']|'')*'), (E?'(?:[^']|'')*')\)/g)].map((m) => [ecrit(m[1]), ecrit(m[2])]);
  assert.ok(cas.length >= 25, `${cas.length} exemples lus`);
  const sortie = { reelKm: [10.42], reelMin: [52, 52.22] }, dit = (texte) => T.dire(texte, { km: 9.6, s: 3000 }, sortie);
  for (const [avant, apres] of cas) { assert.equal(dit(avant), apres, avant); assert.equal(dit(apres), apres, `deux fois : ${apres}`); }
  assert.equal(dit(null), "");
  assert.equal(T.dire("120 km en 5 h", { km: 119.2, s: 17820 }, { reelKm: [120.4], reelMin: [300] }), "119,2 km en 4 h 57", "au-delà de cent kilomètres, la distance s'écrit sans décimale");
  assert.equal(T.dire("10,4 km, montre : 10,6 km", { km: 9.6, s: null }, { reelKm: [10.42, 10.61], reelMin: [52] }), "9,6 km, montre : 9,6 km", "la distance du journal et celle du parcours");
  assert.equal(T.dire("10,42 km en 52 min, 5:01 /km", { km: 9.6, s: null }, sortie), "9,6 km", "sans heure de la partie visible, ni durée ni allure");
  assert.equal(T.dire("10,42 km en 52 min", { km: null, s: null }, sortie), "10,42 km en 52 min", "rien n'est caché : les mots ne changent pas");
});

test("ce que le serveur prépare pour la feuille : les deux dessins, les chiffres à dire, ceux de la personne", () => {
  const cut = { ...COIN, km: 9.6, s: 3000 }, whole = { ...COIN, w: 900, lines: [[0, 0, 900, 500]], km: null, s: null }, bon = { cut, whole, km: [10.42], min: [52] };
  assert.deepEqual(T.apercu(bon), { cache: { dessin: COIN, km: 9.6, s: 3000 }, entier: { dessin: { v: 1, w: 900, h: 500, lines: [[0, 0, 900, 500]] }, km: null, s: null }, reelKm: [10.42], reelMin: [52], ailleurs: false });
  assert.equal(T.apercu({ ...bon, elsewhere: true })?.ailleurs, true, "un groupe ou un défi lit ses vrais chiffres");
  assert.ok(T.apercu({ ...bon, cut: { ...cut, s: null }, min: [] }), "un parcours sans heure");
  for (const x of [null, COIN, { cut, km: [10.42], min: [52] }, { ...bon, km: undefined }, { ...bon, min: ["52"] }, { ...bon, cut: { ...cut, km: 0 } }, { ...bon, cut: { ...cut, km: undefined } }, { ...bon, whole: { v: 2 } }]) assert.equal(T.apercu(x), null, JSON.stringify(x));
});

test("les bornes sont celles du serveur", () => {
  const sql = lu("supabase/migrations/20270105360100_friend_traces.sql");
  assert.match(sql, new RegExp(`cardinality\\(v_keep\\) >= ${T.BORNES.points}`));
  assert.match(sql, new RegExp(`limit ${T.BORNES.lignes}\\)`));
  assert.match(sql, new RegExp(`cardinality\\(p_ids\\) > ${T.BORNES.page} `));
  assert.match(sql, new RegExp(`v_scale := ${T.BORNES.cote} /`));
});

test("aucune écriture que Safari 15 ou Hermes ne sait pas lire", () => assert.doesNotMatch(lu("js/core/trace-amis.js").replace(/\/\*[\s\S]*?\*\//g, ""), /\(\?<[=!]|\\p\{/));
