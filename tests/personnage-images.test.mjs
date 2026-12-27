// F23 : les images du personnage. Chaque étape a les siennes avec chaque aide à la marche, chacune à sa place, et rien n'est lourd.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
const require = createRequire(import.meta.url), C = require("../js/core/personnage-calques.js"), { PIECES, OBJETS } = require("../js/core/personnage.js");
const ATLAS = new URL("../assets/atlas/", import.meta.url), fichier = (nom) => new URL(`${nom}.webp`, ATLAS), poids = (nom) => statSync(fichier(nom)).size;
const AIDES = ["aucune", "baton", "bequilles", "fauteuil", "lame"], RANGS = [...Array(PIECES.length + 1).keys()], FAMILLES = Object.keys(OBJETS);
const taille = (nom) => {
  const b = readFileSync(fichier(nom)), forme = b.toString("latin1", 12, 16);
  if (forme === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (forme === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};

test("chaque étape, avec chaque aide, a ses images, à la taille de leur place, sans sortir de la toile", () => {
  for (const aide of AIDES) for (const rang of RANGS) for (const { quoi, image, place } of C.calques(rang, aide, FAMILLES)) {
    assert.ok(existsSync(fichier(image)), `${image} manque`);
    assert.deepEqual(taille(image), place.slice(2), `${image} (${quoi})`);
    assert.ok(place[0] >= 0 && place[1] >= 0 && place[0] + place[2] <= C.TOILE[0] && place[1] + place[3] <= C.TOILE[1], `${image} sort de la toile`);
  }
});

test("l'ordre des calques : le paysage, la personne, sa cape, les objets ; sans cape avant la première séance", () => {
  assert.deepEqual(C.calques(10, "lame", ["jeu", "endurance"]).map((c) => c.quoi), ["fond", "corps", "cape", "objet", "objet"]);
  assert.deepEqual(C.calques(0, "aucune").map((c) => c.quoi), ["fond", "corps"]);
  assert.deepEqual([...C.OBJETS].sort(), [...FAMILLES].sort(), "chaque famille de sport a son objet");
});

test("chaque cape de l'Atlas a sa teinte dans la lumière du soir ; une cape inconnue prend la première", () => {
  const AUBE = require("../js/core/atlas-aube.js");
  assert.deepEqual(Object.keys(C.TEINTES).sort(), Object.keys(AUBE.capes).sort());
  assert.equal(new Set(Object.values(C.TEINTES)).size, Object.keys(AUBE.capes).length);
  assert.equal(C.teinte("inconnue"), C.TEINTES.sarcelle);
});

test("deux étapes voisines n'ont jamais la même image, et chaque pièce a sa silhouette", () => {
  for (const aide of AIDES) for (const rang of RANGS.slice(1)) {
    const [a, b] = [rang - 1, rang].map((r) => readFileSync(fichier(C.calques(r, aide)[1].image)));
    assert.ok(!a.equals(b), `${aide}, étape ${rang}`);
  }
  const vues = new Set(PIECES.map(({ id }) => readFileSync(fichier(C.piece(id))).toString("latin1")));
  assert.equal(vues.size, PIECES.length);
});

test("le poids : 200 Ko au plus pour un personnage entier avec ses cinq objets, 5 Mo pour toutes les étapes, aucune image oubliée", () => {
  const demandees = new Set(PIECES.map(({ id }) => C.piece(id)));
  for (const aide of AIDES) for (const rang of RANGS) {
    const l = C.calques(rang, aide, FAMILLES).map((c) => c.image), total = l.reduce((s, n) => s + poids(n), 0);
    l.forEach((n) => demandees.add(n));
    assert.ok(total <= 200_000, `${aide}, étape ${rang} : ${Math.round(total / 1000)} Ko`);
  }
  const la = readdirSync(new URL("personnage/", ATLAS)).map((n) => `personnage/${n.replace(/\.webp$/, "")}`);
  assert.deepEqual(la.filter((n) => !demandees.has(n)), [], "une image que rien ne demande");
  const tout = la.reduce((s, n) => s + poids(n), 0);
  assert.ok(tout <= 5_000_000, `${Math.round(tout / 1000)} Ko`);
});
