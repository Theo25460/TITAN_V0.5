// Les images du hameau vivant (F24) : chaque morceau annoncé existe, aucun fichier de trop, et le tout tient dans son budget. Elles sont calculées par
// tools/atlas-3d/hameau.py puis découpées par calques.py ; aucune n'est générée par une IA.
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("../js/core/hameau-calques.js");
const H = require("../js/core/hameau.js"), calques = globalThis.TitanHameauCalques, DOSSIER = new URL("../assets/atlas/hameau/", import.meta.url);
const fichiers = readdirSync(DOSSIER).sort(), poids = (nom) => statSync(new URL(`${nom}.webp`, DOSSIER)).size;
const SAISONS = ["hiver", "printemps", "ete", "automne"], MOMENTS = ["matin", "jour", "soir", "nuit"];

const lumiere = (a) => ({ saison: a.split("-")[0], moment: a.split("-")[1] });

test("chaque morceau a son image et sa place, et aucun fichier ne reste sans emploi", () => {
  const voulus = Object.keys(calques).flatMap((a) => [...H.couches(10, lumiere(a)).images, ...Object.entries(calques[a]).filter(([k]) => !(k > 0)).map(([k, place]) => ({ fichier: `${a}-${k}`, place }))]);
  assert.deepEqual([...new Set(voulus.map((x) => `${x.fichier}.webp`))].sort(), fichiers);
  for (const { fichier, place: [g, h, l, t] } of voulus) assert.ok(g >= 0 && h >= 0 && l > 0 && t > 0 && g + l <= 100.01 && h + t <= 100.01, `${fichier} reste dans le cadre`);
});

test("dix états visibles dans chaque ambiance : chacun apporte son morceau", () => {
  for (const [a, morceaux] of Object.entries(calques)) assert.deepEqual(Object.keys(morceaux).filter((k) => k > 0).map(Number).sort((x, y) => x - y), [2, 3, 4, 5, 6, 7, 8, 9, 10], a);
});

test("les six décors existent aux quatre endroits, dans chaque lumière", () => {
  for (const [a, morceaux] of Object.entries(calques)) for (const d of H.DECORS) for (const p of H.PLACES) assert.ok(morceaux[`${d.id}-${p.id}`], `${a} ${d.id} ${p.id}`);
});

test("le jour de la fête, chaque habitant que l'on voit d'ordinaire a sa place autour des danseurs", () => {
  for (const [a, morceaux] of Object.entries(calques)) for (const h of H.HABITANTS) if (morceaux[`gens-${h.id}`]) assert.ok(morceaux[`fete-${h.id}`], `${a} ${h.id}`);
});

test("à toute heure et en toute saison, l'écran a une image", () => {
  for (const saison of SAISONS) for (const moment of MOMENTS) assert.ok(H.couches(1, { saison, moment })?.images.length === 1, `${saison} ${moment}`);
});

test("le poids : une visite reste sous 450 Ko, tout le hameau sous 2,5 Mo", () => {
  for (const a of Object.keys(calques)) {
    // Le village entier, et le plus lourd des décors à chacun des quatre endroits.
    const posees = H.PLACES.map((p) => Math.max(...H.DECORS.map((d) => poids(`${a}-${d.id}-${p.id}`)))), visite = [...H.couches(10, lumiere(a)).images.map((x) => poids(x.fichier)), ...posees].reduce((s, x) => s + x, 0);
    assert.ok(visite < 450 * 1024, `${a} : ${Math.round(visite / 1024)} Ko`);
  }
  assert.ok(fichiers.reduce((s, f) => s + poids(f.replace(/\.webp$/, "")), 0) < 2.5 * 1024 * 1024);
});

test("l'application porte les mêmes images", () => {
  const liste = readFileSync(new URL("../mobile/src/core/atlasImages.generated.ts", import.meta.url), "utf8");
  for (const f of fichiers) assert.ok(liste.includes(`hameau/${f.replace(/\.webp$/, "")}`) && existsSync(new URL(`../mobile/assets/atlas/hameau/${f}`, import.meta.url)), f);
});
