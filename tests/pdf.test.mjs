// N7 : le bilan s'exporte en PDF, écrit sur l'appareil. Même octet pour octet sur le site et dans l'application, sans dépendance.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const PDF = require("../js/core/pdf.js");
const texte = (octets) => Buffer.from(octets).toString("latin1");

test("un fichier PDF juste : en-tête, table des objets, fin", () => {
  const d = PDF.creer({ titre: "Bilan de décembre", langue: "fr" });
  d.titre("Bilan de décembre");
  d.paragraphe("Douze séances, 9 h 40.");
  const s = texte(d.octets());
  assert.ok(s.startsWith("%PDF-1.4\n"));
  assert.ok(s.endsWith("%%EOF\n"));
  const depart = Number(/startxref\n(\d+)\n/.exec(s)[1]);
  assert.equal(s.slice(depart, depart + 4), "xref");
  const lignes = s.slice(depart).split("\n"), nb = Number(lignes[1].split(" ")[1]);
  for (let i = 1; i < nb; i++) {
    const ou = Number(lignes[2 + i].slice(0, 10));
    assert.ok(s.slice(ou).startsWith(`${i} 0 obj`), `l'objet ${i} est à sa place`);
    assert.equal(`${lignes[2 + i]}\n`.length, 20, "une entrée de la table fait vingt octets");
  }
  for (const m of s.matchAll(/\/Length (\d+) >>\nstream\n/g)) assert.equal(s.slice(m.index + m[0].length + Number(m[1])).startsWith("\nendstream"), true, "la longueur annoncée est la vraie");
  assert.match(s, /\/Lang \(fr\)/);
});

test("les accents, les guillemets et les signes du français sont écrits ; un signe inconnu ne casse rien", () => {
  assert.deepEqual(PDF.coder("é€’–œ"), [0xe9, 0x80, 0x92, 0x96, 0x9c]);
  assert.deepEqual(PDF.coder("−12"), [0x96, 0x31, 0x32], "le signe moins");
  assert.deepEqual(PDF.coder("a\u202fb"), [0x61, 0xa0, 0x62], "l'espace fine insécable");
  assert.deepEqual(PDF.coder("ā"), [0x61], "une lettre inconnue perd son accent");
  assert.deepEqual(PDF.coder("bravo 🎉 !"), [...Buffer.from("bravo  !")], "un émoji disparaît");
  const d = PDF.creer({ titre: "x" });
  d.paragraphe("Parenthèse ( ouverte \\ et fermée )");
  assert.ok(texte(d.octets()).includes("\\( ouverte \\\\ et ferm\\351e \\)"));
});

test("une phrase longue passe à la ligne, un mot trop long se coupe, rien ne sort de la page", () => {
  const mots = "Une phrase assez longue pour tenir sur plusieurs lignes du document sans jamais dépasser la marge de droite. ".repeat(4);
  const lignes = PDF.couper(mots, 11, 300);
  assert.ok(lignes.length > 4);
  for (const l of lignes) assert.ok(PDF.largeur(l, 11) <= 300, l);
  assert.equal(lignes.join(" "), mots.trim());
  for (const l of PDF.couper("x".repeat(400), 11, 300)) assert.ok(PDF.largeur(l, 11) <= 300);
  assert.deepEqual(PDF.couper("un\ndeux", 11, 300), ["un", "deux"], "un retour à la ligne est gardé");
});

test("un long bilan prend plusieurs pages, chacune numérotée, sans jamais séparer un dessin", () => {
  const d = PDF.creer({ titre: "Long" });
  for (let i = 0; i < 40; i++) { d.titre(`Analyse ${i}`, 2); d.paragraphe("Une phrase."); d.dessin(120, (g) => g.trait([[0, 0], [100, 50]])); }
  const s = texte(d.octets()), pages = Number(/\/Type \/Pages \/Count (\d+)/.exec(s)[1]);
  assert.ok(pages > 5);
  assert.equal((s.match(/\/Type \/Page /g) || []).length, pages);
  assert.ok(s.includes(`(1 / ${pages})`) && s.includes(`(${pages} / ${pages})`));
});

test("le dessin : traits, rectangles, points et textes, avec l'origine en haut à gauche", () => {
  const d = PDF.creer({ titre: "Dessin" });
  let large = 0;
  d.dessin(100, (g) => { large = g.largeur; g.rectangle(0, 0, 10, 20, "#2F6BD8"); g.trait([[0, 0], [10, 10]], { couleur: "#000000", epais: 2, pointille: true }); g.point(5, 5, 2); g.texte("5:20", 0, 10, { taille: 8, aligne: "fin" }); });
  assert.ok(large > 400 && large < 560);
  const s = texte(d.octets());
  assert.match(s, /0\.184 0\.42 0\.847 rg/);
  assert.match(s, /\[3 3\] 0 d/);
  assert.ok(s.includes("(5:20)"));
  assert.throws(() => PDF.creer({ titre: "x" }).dessin(2000, () => {}), /trop haut/);
});

test("aucune donnée cachée : ni auteur, ni compte, ni heure d'écriture", () => {
  const s = texte(PDF.creer({ titre: "Bilan" }).octets());
  assert.doesNotMatch(s, /\/Author|\/CreationDate|\/ModDate/);
});
