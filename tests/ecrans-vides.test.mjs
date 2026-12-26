// F5 : un écran vide montre la forme de ce qu'il contiendra, et chaque page de l'application montre ses formes grises avant tout script.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url), ROOT = new URL("..", import.meta.url).pathname, lire = (p) => readFileSync(ROOT + p, "utf8");
const PAGES = readdirSync(ROOT).filter((f) => f.endsWith(".html") && /js\/app\/shell(?:-nav)?\.js/.test(lire(f)));
/** Les pages qui montrent autre chose qu'un écran à remplir : leur texte est déjà dans la page. */
const TEXTE = new Set(["dynamic-page.html", "service.html", "network-error.html"]);

test("chaque page de l'application a ses formes grises dans son HTML, dites une fois, cachées à la lecture", () => {
  const sans = PAGES.filter((f) => !TEXTE.has(f) && !/class="(?:sq|asc-skeleton)[ "]/.test(lire(f)));
  assert.deepEqual(sans, []);
  const avec = PAGES.filter((f) => lire(f).includes("data-ouverture"));
  assert.ok(avec.length >= 17, `${avec.length} pages`);
  for (const f of avec) {
    const h = lire(f), i = h.indexOf('<div class="sq la">'), zone = h.slice(h.lastIndexOf("<", h.indexOf("data-ouverture")), i);
    assert.match(zone, /\bid="[^"]+"/, `${f} : la zone a un nom, le script la retrouve`);
    assert.match(zone, /aria-busy="true"/, f);
    assert.equal(h.split('<div class="sq la">').length, 2, `${f} : une seule fois`);
    assert.match(h.slice(i, i + 200), /^<div class="sq la"><span class="hors-ecran" role="status">Chargement<\/span><div class="sq-page[^"]*" aria-hidden="true">/, f);
  }
});

test("tant que la première lecture dure, le script garde les formes de la page ; ailleurs, le squelette ordinaire", () => {
  const formes = '<div class="sq la">formes</div>', zone = { id: "journal", querySelector: () => ({ outerHTML: formes }) };
  const contexte = { document: { querySelectorAll: () => [zone] }, titanTexte: String, titanIcon: String };
  vm.runInNewContext(lire("js/ui/base.js"), contexte);
  const UI = contexte.TitanUI;
  assert.equal(UI.ouverture({ id: "journal" }, { nombre: 6 }), formes);
  assert.equal(UI.ouverture({ id: "autre" }, { nombre: 6 }), UI.squelette({ nombre: 6 }));
  assert.equal(UI.ouverture(null), UI.squelette());
});

test("les formes à venir ne se lisent pas, ne se touchent pas et ne montrent aucun faux chiffre", () => {
  globalThis.titanIcon = (n) => `<svg data-i="${n}"></svg>`;
  const UI = require("../js/ui/base.js");
  const h = UI.aVenir({ titre: 30, rangs: [{ visuel: "<b></b>", nom: 40, detail: 20, valeur: 50 }, { nom: 30 }] });
  assert.match(h, /^<div class="a-venir" inert aria-hidden="true">/);
  assert.equal(h.split('class="lig"').length - 1, 2);
  assert.equal(h.replace(/<[^>]+>/g, ""), "", "aucun mot, aucun chiffre");
  const vide = UI.vide({ phrase: "Rien ici.", bouton: { libelle: "Noter" }, formes: h });
  assert.ok(vide.indexOf("Noter") < vide.indexOf("a-venir"), "la phrase et le bouton d'abord");
  assert.equal(UI.vide({ phrase: "Rien ici." }).includes("a-venir"), false);
});
