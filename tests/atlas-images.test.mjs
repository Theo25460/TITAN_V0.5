// Les images de l'Atlas : chaque image demandée par un écran existe, l'application porte les mêmes que le site, et la région tient
// dans deux mégaoctets (document de jeu, partie 10.3). Elles sont calculées par tools/atlas-3d/, jamais générées par une IA.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { AUBE } from "../tools/atlas/robot.mjs";
import { ecarts } from "../mobile/scripts/sync-atlas-images.mjs";
const DOSSIER = new URL("../assets/atlas/", import.meta.url);
const la = (nom) => existsSync(new URL(`${nom}.webp`, DOSSIER)), poids = (d) => readdirSync(new URL(`${d}/`, DOSSIER)).reduce((s, n) => s + statSync(new URL(`${d}/${n}`, DOSSIER)).size, 0);
/** Largeur et hauteur écrites dans l'en-tête d'un fichier WebP. */
const taille = (nom) => {
  const b = readFileSync(new URL(`${nom}.webp`, DOSSIER)), forme = b.toString("latin1", 12, 16);
  if (forme === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (forme === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};
const AIDES = ["aucune", "baton", "bequilles", "fauteuil", "lame"];

test("chaque scène, chaque épreuve, chaque objet et chaque aide de marche a son image", () => {
  const voulues = new Set(["scenes/bivouac", "monde/aube", "carte/nuit"]);
  for (const s of Object.values(AUBE.scenes)) voulues.add(`scenes/${s.image}`);
  for (const id of Object.keys(AUBE.epreuves)) for (const suite of ["", "-regard"]) voulues.add(`epreuves/${id}${suite}`);
  for (const [id, o] of Object.entries(AUBE.objets)) for (const nom of [`objets/${id}`, ...(o.genre === "compagnon" ? [`perso/${id}`] : [])]) voulues.add(nom);
  for (const a of AIDES) for (const couche of ["fond", "cape", "ombre"]) for (const d of ["perso", "pion"]) voulues.add(`${d}/${a}-${couche}`);
  assert.ok(voulues.size > 60, `${voulues.size} images`);
  assert.deepEqual([...voulues].filter((n) => !la(n)), []);
});

test("chaque manière de bâtir se voit sur la carte", () => {
  for (const [id, o] of Object.entries(AUBE.ouvrages)) for (const maniere of Object.keys(o.choix || {}).slice(1)) {
    const piece = `${o.lieu}-${maniere}`;
    assert.ok(AUBE.carte.places[piece] && la(`carte/${piece}`), `${id} : ${piece}`);
    assert.ok(!readFileSync(new URL(`carte/${piece}.webp`, DOSSIER)).equals(readFileSync(new URL(`carte/${o.lieu}-r.webp`, DOSSIER))), `${piece} se distingue de la première manière`);
  }
});

test("les couches d'un personnage se superposent au point près", () => {
  for (const d of ["perso", "pion"]) {
    const premiere = taille(`${d}/aucune-fond`);
    for (const a of AIDES) for (const couche of ["fond", "cape", "ombre"]) assert.deepEqual(taille(`${d}/${a}-${couche}`), premiere, `${d}/${a}-${couche}`);
  }
  for (const [id, o] of Object.entries(AUBE.objets)) if (o.genre === "compagnon") assert.deepEqual(taille(`perso/${id}`), taille("perso/aucune-fond"), id);
  for (const id of Object.keys(AUBE.epreuves)) assert.deepEqual(taille(`epreuves/${id}-regard`), taille(`epreuves/${id}`), id);
});

test("l'application porte les images du site, et rien d'autre", () => {
  const e = ecarts();
  assert.deepEqual([e.manquantes, e.deTrop, e.liste], [[], [], false], "node mobile/scripts/sync-atlas-images.mjs");
  // Android range les images sous un nom sans tiret : deux noms qui n'y diffèrent plus se remplaceraient.
  const android = e.noms.map((n) => `assets_atlas_${n.replace(/\.webp$/, "")}`.toLowerCase().replace(/\//g, "_").replace(/[^a-z0-9_]/g, ""));
  assert.equal(new Set(android).size, android.length);
});

test("la région pèse deux mégaoctets au plus, tout l'Atlas deux et demi", () => {
  const region = ["carte", "scenes", "epreuves", "objets"].reduce((s, d) => s + poids(d), 0), commun = ["perso", "pion", "monde"].reduce((s, d) => s + poids(d), 0);
  assert.ok(region <= 2_000_000, `la région pèse ${Math.round(region / 1000)} Ko`);
  assert.ok(region + commun <= 2_500_000, `l'Atlas pèse ${Math.round((region + commun) / 1000)} Ko`);
});
