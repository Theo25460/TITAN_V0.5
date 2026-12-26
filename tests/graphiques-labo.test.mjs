// Les formes de graphique du laboratoire (N7) : chaque point a sa place, sa valeur se lit au clavier et dans un tableau.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("../js/textes/fr.js");
require("../js/textes/laboratoire.js");
require("../js/ui/base.js");
require("../js/ui/graphiques.js");
const { gradins } = require("../js/core/laboratoire.js").calculs;
const { nuage, annee, charge, courbes, groupes, croise } = require("../js/ui/graphiques-labo.js");
const JOUR = 86400000, positions = (html) => /data-positions="([^"]*)"/.exec(html)[1].split(" ").map(Number), lignes = (html) => [...html.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>([^<]*)<\/td><\/tr>/g)].map((m) => [m[1], m[2]]);
const hauts = (html) => [...html.matchAll(/class="gr-p[^"]*" style="left:([\d.]+)%;top:([\d.]+)%"/g)].map((m) => [Number(m[1]), Number(m[2])]);

test("les graduations sont rondes, trois au plus, et restent dans l'échelle", () => {
  assert.deepEqual(gradins(0, 500), [0, 200, 400]);
  assert.deepEqual(gradins(5.4, 6, "min/km").map((v) => Math.round(v * 60)), [330, 345, 360]); // 5:30, 5:45, 6:00
  for (const [a, b, u] of [[0, 1], [0.02, 0.05], [3, 3.01], [5.1, 5.2, "min/km"], [1.6, 2.4, "min/100 m"], [40, 180], [0, 12345]]) {
    const g = gradins(a, b, u);
    assert.ok(g.length >= 1 && g.length <= 3, `${a}–${b} : ${g}`);
    assert.ok(g.every((v) => v >= a - 1e-9 && v <= b + 1e-9), `${a}–${b} : ${g}`);
  }
  assert.deepEqual(gradins(7, 7), [7]);
  // Un seul repère ne dit pas l'échelle : dès que les valeurs s'étalent, il y en a deux ou trois, ronds.
  assert.deepEqual(gradins(1.2, 9.3, "/10"), [4, 8]);
  for (const u of ["/10", "kg", "min/km", "min", ""]) for (let a = 0; a < 60; a++) for (let e = 1; e < 60; e++) {
    const min = a / 2, max = min + e / 4, g = gradins(min, max, u);
    assert.ok(g.length >= 2 && g.length <= 3 && g.every((v) => v >= min - 1e-9 && v <= max + 1e-9), `${min} à ${max} ${u} : ${g}`);
  }
});

test("nuage : la place d'un point est sa date, pas son rang ; une allure plus rapide est plus haute", () => {
  const points = [{ t: 0, v: 6 }, { t: 10 * JOUR, v: 5.5 }, { t: 40 * JOUR, v: 5 }];
  const html = nuage({ phrase: "Une question", points, de: 0, a: 40 * JOUR, mieux: "bas", unite: "min/km", format: (v) => `${v} min`, libelles: ["a", "b", "c"] });
  assert.deepEqual(positions(html), [0, 25, 100]);
  const p = hauts(html);
  assert.deepEqual(p.map((x) => x[0]), [0, 25, 100]);
  assert.ok(p[0][1] > p[1][1] && p[1][1] > p[2][1], "5:00 au-dessus de 6:00");
  assert.deepEqual(lignes(html), [["a", "6 min"], ["b", "5.5 min"], ["c", "5 min"]]);
  assert.match(html, /<input type="range" class="gr-lecture" min="0" max="2"/);
  assert.doesNotMatch(html, /polygon|polyline/, "sans médiane, des points seulement");
  const force = hauts(nuage({ phrase: "Q", points, de: 0, a: 40 * JOUR, mieux: "haut", format: String, libelles: ["a", "b", "c"] }));
  assert.ok(force[0][1] < force[2][1], "une charge plus lourde est plus haute");
});

test("nuage : la médiane et sa bande tiennent dans le cadre, le premier et le dernier niveau sont écrits", () => {
  const points = Array.from({ length: 12 }, (_, k) => ({ t: k * JOUR, v: 100 + k })), mediane = points.slice(2, 10).map((p) => ({ t: p.t, v: p.v }));
  const html = nuage({ phrase: "Q", points, mediane, bande: 3, de: 0, a: 11 * JOUR, mieux: "haut", format: (v) => `${v} kg`, libelles: points.map((_, k) => `s${k}`) });
  const bande = /<polygon class="gr-bande" points="([^"]*)"/.exec(html)[1].split(" ").map(Number);
  assert.equal(bande.length, mediane.length * 4);
  assert.ok(bande.every((v) => v >= 0 && v <= 100), bande.join(" "));
  assert.match(html, /gr-note debut[^>]*>102\skg/);
  assert.match(html, /gr-note fin[^>]*>109\skg/);
});

test("nuage : le niveau de la fin s'écrit hors de la courbe, même après un pic", () => {
  const points = [100, 101, 102, 103, 104, 105, 106, 107, 112, 108].map((v, k) => ({ t: k * JOUR, v })), html = nuage({ phrase: "Q", points, mediane: points, de: 0, a: 9 * JOUR, mieux: "haut", format: String, libelles: points.map((_, k) => `s${k}`) });
  const ligne = /<polyline points="([^"]*)"/.exec(html)[1].split(" ").map(Number).filter((_, k) => k % 2), [, classe, top] = /gr-note (fin[^"]*)" style="left:[\d.]+%;top:([\d.]+)%"/.exec(html);
  assert.equal(classe, "fin dessous", "au-dessus, elle couvrirait le pic de l'avant-dernier point");
  assert.ok(Number(top) >= Math.max(...ligne.slice(8)), top);
});

test("nuage : un seul point, ou des valeurs égales, ne cassent pas l'échelle", () => {
  for (const points of [[{ t: 5, v: 3 }], [{ t: 1, v: 3 }, { t: 9, v: 3 }]]) {
    const html = nuage({ phrase: "Q", points, de: 0, a: 10, mieux: "haut", format: String, libelles: points.map(String) });
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
    assert.ok(hauts(html).every(([, y]) => y === 50));
  }
  assert.doesNotMatch(nuage({ phrase: "Q", points: [], de: 0, a: 10, mieux: "haut", format: String, libelles: [] }), /NaN|Infinity|undefined|gr-lecture/);
});

test("nuage : un repère de cycle se pose à sa date, seulement s'il est dans la période", () => {
  const html = nuage({ phrase: "Q", points: [{ t: 0, v: 1 }, { t: 100, v: 2 }], de: 0, a: 100, format: String, libelles: ["a", "b"], jalons: [{ t: 40, texte: "10 km" }, { t: 400, texte: "Plus tard" }] });
  assert.match(html, /gr-jalon" style="left:40%"[^>]*><span>10\skm/);
  assert.doesNotMatch(html, /Plus tard/);
});

test("une année : sept lignes, une colonne par semaine, cinq forces ; un jour à venir n'a pas de case", () => {
  const vide = { minutes: 0, ids: [], sansDuree: 0 }, semaines = [
    { jours: [{ minutes: 20, ids: ["a"], sansDuree: 0 }, vide, { minutes: 45, ids: ["b"], sansDuree: 0 }, vide, { minutes: 75, ids: ["c"], sansDuree: 0 }, vide, { minutes: 200, ids: ["d"], sansDuree: 0 }] },
    { jours: [{ minutes: 0, ids: ["e"], sansDuree: 1 }, vide, null, null, null, null, null] },
  ];
  const html = annee({ phrase: "Q", semaines, libelles: ["s1", "s2"], valeurs: ["4 jours", "1 jour"] });
  assert.deepEqual([...html.matchAll(/data-force="(\d|)"/g)].map((m) => m[1]), ["1", "0", "2", "0", "3", "0", "4", "1", "0", "", "", "", "", ""], "une séance sans durée compte comme un jour, à la plus petite force");
  assert.deepEqual(positions(html), [25, 75]);
  assert.deepEqual(lignes(html), [["s1", "4 jours"], ["s2", "1 jour"]]);
});

test("la charge : la bande d'habitude suit ses semaines et laisse un trou là où elle n'existe pas", () => {
  const barres = [100, 200, 300, 400, 150].map((valeur, k) => ({ valeur, encours: k === 4 })), bande = [null, { bas: 80, haut: 120 }, { bas: 120, haut: 180 }, null, { bas: 200, haut: 300 }];
  const html = charge({ phrase: "Q", barres, bande, libelles: ["a", "b", "c", "d", "e"], format: String });
  assert.equal([...html.matchAll(/<polygon class="gr-bande"/g)].length, 2, "deux morceaux, un trou au milieu");
  assert.equal([...html.matchAll(/class="gr-b"/g)].length, 4);
  assert.equal([...html.matchAll(/class="gr-b ici"/g)].length, 1);
  assert.deepEqual(positions(html), [10, 30, 50, 70, 90]);
  for (const b of html.matchAll(/<polygon class="gr-bande" points="([^"]*)"/g)) assert.ok(b[1].split(" ").map(Number).every((v) => v >= 0 && v <= 100));
});

test("les courbes : deux périodes se distinguent sans la couleur, et la lecture dit les deux", () => {
  const html = courbes({ phrase: "Q", xs: [1, 5, 60], series: [{ nom: "Cette période", valeurs: [4, 5, null] }, { nom: "Celle d’avant", valeurs: [4.2, null, 6] }], mieux: "bas", unite: "min/km", format: (v) => `${v}`, libelles: ["1 min", "5 min", "1 h"], reperes: [] });
  assert.match(html, /<polyline points="0 [\d.]+ 50 [\d.]+"\/>/);
  assert.match(html, /class="gr-legende/);
  assert.match(html, /class="attendu"|gr-p avant/, "la période d'avant a sa propre forme");
  assert.deepEqual(lignes(html), [["1 min", "4, avant 4.2"], ["5 min", "5"], ["1 h", "avant 6"]]);
  assert.doesNotMatch(courbes({ phrase: "Q", xs: [1, 5], series: [{ nom: "Cette période", valeurs: [4, 5] }], format: String, libelles: ["a", "b"] }), /gr-legende/, "une seule courbe n'a pas de légende");
});

test("les groupes : une ligne par groupe, tous les points, la médiane en trait, les nombres écrits", () => {
  const html = groupes({ phrase: "Q", groupes: [{ nom: "Avant", valeurs: [1, 2, 3], mediane: 2, q1: 1.5, q3: 2.5 }, { nom: "Après", valeurs: [3, 4, 5], mediane: 4, q1: 3.5, q3: 4.5 }], format: (v) => `${v} kg`, mieux: "haut" });
  assert.equal([...html.matchAll(/<li/g)].length, 2);
  assert.equal([...html.matchAll(/class="pt"/g)].length, 6);
  const m = [...html.matchAll(/class="md" style="left:([\d.]+)%"/g)].map((x) => Number(x[1]));
  assert.ok(m[0] < m[1]);
  assert.match(html, /3\sséances/);
  assert.doesNotMatch(html, /NaN|undefined/);
  const allures = [...groupes({ phrase: "Q", groupes: [{ nom: "Avant", valeurs: [6], mediane: 6, q1: 6, q3: 6 }, { nom: "Après", valeurs: [5], mediane: 5, q1: 5, q3: 5 }], format: String, mieux: "bas" }).matchAll(/class="md" style="left:([\d.]+)%"/g)].map((x) => Number(x[1]));
  assert.ok(allures[0] < allures[1], "plus à droite, c'est mieux : l'allure rapide y est");
});

test("croiser deux mesures : une échelle par axe, la lecture va de gauche à droite", () => {
  const html = croise({ phrase: "Q", points: [{ x: 3, y: 5 }, { x: 1, y: 8 }, { x: 5, y: 2 }], nomX: "Sommeil", nomY: "Ressenti", formatX: (v) => `${v} sur 5`, formatY: (v) => `${v} sur 10` });
  const p = positions(html);
  assert.deepEqual(p, [...p].sort((a, b) => a - b));
  assert.deepEqual(lignes(html), [["1 sur 5", "8 sur 10"], ["3 sur 5", "5 sur 10"], ["5 sur 5", "2 sur 10"]]);
  assert.match(html, /Sommeil/);
  assert.match(html, /Ressenti/);
});

test("aucun texte venu d'une séance n'entre comme du code", () => {
  const piege = '<img src=x onerror="1">', html = [nuage({ phrase: piege, points: [{ t: 0, v: 1 }], de: 0, a: 1, format: () => piege, libelles: [piege], jalons: [{ t: 0.5, texte: piege }] }), groupes({ phrase: piege, groupes: [{ nom: piege, valeurs: [1], mediane: 1, q1: 1, q3: 1 }], format: () => piege }), croise({ phrase: piege, points: [{ x: 1, y: 1 }], nomX: piege, nomY: piege, formatX: () => piege, formatY: () => piege }), courbes({ phrase: piege, xs: [1], series: [{ nom: piege, valeurs: [1] }, { nom: piege, valeurs: [2] }], format: () => piege, libelles: [piege] })].join("");
  assert.doesNotMatch(html, /<img/);
});
