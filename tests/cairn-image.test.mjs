// F15 : l'image du cairn suit sa règle sans la connaître. Une pierre de plus montre un morceau de plus, et l'écran se lit sans image.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
const require = createRequire(import.meta.url), H = require("../js/core/hameau.js"), I = require("../js/core/cairn-image.js"), C = require("../js/core/cairn-calques.js");
const DOSSIER = new URL("../assets/atlas/cairn/", import.meta.url);
/** De petites places pour les essais : vingt-cinq pierres, deux lumières. */
const PETIT = (() => {
  const planche = (k, max) => [200, 100, ...Array.from({ length: 10 }, (_, i) => k * 10 + i).filter((n) => n > 0 && n <= max).map((n) => [n, 100 + n, 200 - n, 30, 20, (n % 10) * 20, 0])];
  return { largeur: 780, hauteur: 980, max: 25, jour: [0, 1, 2].map((k) => planche(k, 25)), hiver: [0, 1, 2].map((k) => planche(k, 25)) };
})();

test("aucune pierre : le lieu seul ; puis chaque pierre ajoute un morceau, et dix pierres tiennent en une planche", () => {
  assert.deepEqual(I.plan(0, "jour", PETIT), { largeur: 780, hauteur: 980, fond: "jour-fond", planche: null, morceaux: [] });
  for (let n = 1; n <= 25; n++) {
    const p = I.plan(n, "jour", PETIT);
    assert.equal(p.planche.fichier, `jour-${Math.floor(n / 10)}`);
    assert.equal(p.morceaux.length, n < 10 ? n : (n % 10) + 1, `${n} pierres`);
    assert.equal(p.morceaux.at(-1).pierre, n, "la dernière posée est la dernière dessinée");
  }
});

test("au-delà de la dernière pierre dessinée, le cairn garde sa plus grande forme ; un nombre étrange ne casse rien", () => {
  assert.deepEqual(I.plan(280, "jour", PETIT), I.plan(25, "jour", PETIT));
  for (const n of [-3, NaN, null, undefined, "x"]) assert.equal(I.plan(n, "jour", PETIT).morceaux.length, 0);
  assert.equal(I.plan(3.9, "jour", PETIT).morceaux.length, 3);
});

test("une lumière pas encore peinte laisse la place au jour ; sans aucune image, l'écran se lit sans elle", () => {
  assert.equal(I.plan(4, "soir", PETIT).fond, "jour-fond");
  assert.equal(I.plan(4, "hiver", PETIT).fond, "hiver-fond");
  assert.equal(I.plan(4, "jour", {}), null);
  assert.equal(I.plan(4, "jour", null), null);
});

test("la lumière suit l'heure et la saison du téléphone, au nord comme au sud", () => {
  const l = (mois, h, sud = false) => I.lumiere(new Date(2026, mois - 1, 15, h, 30), { sud });
  assert.deepEqual([[7, 12], [7, 18], [7, 20], [7, 23], [7, 5], [10, 16], [10, 18]].map(([m, h]) => l(m, h)), ["jour", "jour", "soir", "soir", "soir", "jour", "soir"]);
  for (const h of [0, 9, 12, 17, 23]) for (const m of [12, 1, 2]) assert.equal(l(m, h), "hiver", "la neige reste à toute heure");
  assert.equal(l(1, 12, true), "jour", "janvier est en été dans le sud");
  assert.equal(l(7, 12, true), "hiver");
  // Du 1er décembre au dernier jour de février, jamais un pré fleuri à côté d'un hameau sous la neige : chaque jour, chaque heure, même le 29 février.
  const vues = new Set(), HEURES = { jour: ["matin", "jour"], soir: ["soir", "nuit"] };
  for (const d = new Date(2027, 0, 1, 0, 0); d.getFullYear() < 2028; d.setHours(d.getHours() + 1)) for (const sud of [false, true]) {
    const h = H.lumiere(d, { sud }), c = I.lumiere(d, { sud });
    assert.ok(c === "hiver" ? h.saison === "hiver" : h.saison !== "hiver" && HEURES[c].includes(h.moment), `le cairn et le hameau montrent le même temps : ${d.toString()}`);
  }
  for (const d = new Date(2027, 11, 1, 0, 0); d < new Date(2028, 2, 1); d.setHours(d.getHours() + 1)) vues.add(I.lumiere(d, { sud: false }));
  assert.deepEqual([...vues], ["hiver"]);
  assert.deepEqual([new Date(2027, 10, 30, 23, 59), new Date(2028, 2, 1, 0, 0), new Date(2028, 2, 1, 12, 0)].map((d) => I.lumiere(d, { sud: false })), ["soir", "soir", "jour"], "la veille et le lendemain, l'heure compte de nouveau");
});

test("les images et leurs places vont ensemble : chaque pierre a son morceau, rien ne manque, rien ne traîne, et le tout reste léger", { skip: !C.max && "les images ne sont pas encore calculées" }, () => {
  const lumieres = Object.keys(C).filter((k) => Array.isArray(C[k])), attendus = lumieres.flatMap((l) => [`${l}-fond.webp`, ...C[l].map((_, k) => `${l}-${k}.webp`)]);
  assert.deepEqual(lumieres.sort(), ["hiver", "jour", "soir"]);
  assert.deepEqual(readdirSync(DOSSIER).filter((f) => f.endsWith(".webp")).sort(), attendus.sort());
  for (const l of lumieres) for (let n = 1; n <= C.max; n++) {
    const p = I.plan(n, l);
    assert.equal(p.morceaux.at(-1).pierre, n, `${l} ${n}`);
    for (const m of p.morceaux) assert.ok(m.l > 3 && m.h > 3 && m.x >= 0 && m.y >= 0 && m.x + m.l <= p.largeur && m.y + m.h <= p.hauteur && m.dx + m.l <= p.planche.l && m.dy + m.h <= p.planche.h, `${l} ${n} ${m.pierre}`);
  }
  const poids = (f) => statSync(new URL(f, DOSSIER)).size, total = attendus.reduce((s, f) => s + poids(f), 0);
  assert.ok(total < 1_300_000, `${total} octets en tout`);
  for (const l of lumieres) assert.ok(poids(`${l}-fond.webp`) + Math.max(...C[l].map((_, k) => poids(`${l}-${k}.webp`))) < 230_000, `${l} : deux images par visite`);
});
