// N2 : le serveur juge une séance structurée, un modèle et un exercice comme le site et l'application. Les deux copies faites à la main dans le
// SQL (les cas communs, les listes et les bornes) sont comparées ici à leur source ; ce qu'elles font est essayé dans sql/tests/300_structured_session.sql.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), require = createRequire(import.meta.url);
const S = require("../js/core/structure.js"), M = require("../js/core/modeles.js");
const migration = lire("supabase/migrations/20270102010100_structured_session.sql");

test("l'essai SQL relit les mêmes cas que le site et l'application", () => {
  const commun = JSON.parse(lire("tests/fixtures/seance-structuree.json")), sql = lire("sql/tests/300_structured_session.sql");
  const copie = JSON.parse(sql.split("$cases$")[1]);
  assert.deepEqual(copie, { valides: commun.valides, refuses: commun.refuses }, "recopier les cas de tests/fixtures/seance-structuree.json dans sql/tests/300_structured_session.sql");
  assert.ok(sql.includes(`n = ${commun.valides.length + commun.refuses.length},`), "l'essai SQL compte tous les cas");
});

test("les listes et les bornes du serveur sont celles des modules partagés", () => {
  const liste = (v) => `(${v.map((x) => `'${x}'`).join(", ")})`;
  for (const v of [M.MUSCLES, M.MATERIEL, S.GENRES, S.GENRES.filter((g) => g !== "effort")]) assert.ok(migration.includes(`not in ${liste(v)}`), liste(v));
  assert.ok(migration.includes(`(op -> 'title', ${M.TITRE})`) && migration.includes(`length(title) between 1 and ${M.TITRE}`));
  assert.ok(migration.includes(`(op -> 'name', ${S.MAX.nom})`) && migration.includes(`length(name) between 1 and ${S.MAX.nom} and length(note) <= ${M.NOTE}`));
  assert.ok(migration.includes(`(block -> 'name', ${S.MAX.nom})`) && migration.includes(`(block -> 'variant', ${S.MAX.variante})`));
  assert.ok(migration.includes(`(p -> 'parts') not between 1 and ${S.MAX.parts}`) && migration.includes(`(part -> 'blocks') not between 1 and ${S.MAX.blocks}`)
    && migration.includes(`(block -> 'sets') not between 1 and ${S.MAX.sets}`) && migration.includes(`total > ${S.MAX.totalSets}`));
  assert.equal(M.VIDE.limits.templates, Number(migration.match(/then 20 else (\d+) end/)[1]));
  assert.equal(M.VIDE.limits.exercises, Number(migration.match(/'exercises', (\d+), 'templates'/)[1]));
});

test("aux limites, le site ne garde rien que le serveur refuserait", () => {
  // Les bornes écrites dans le SQL, essayées sur le module : la borne passe, un pas au-delà non.
  const bornes = (nom) => JSON.parse(migration.match(new RegExp(`${nom} constant jsonb := '([^']+)'`))[1]);
  const seance = (mesure) => ({ v: 1, parts: [{ sport: "running", plan: mesure }] }), serie = (mesure) => ({ v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Squat", sets: [{ plan: mesure }] }] }] });
  for (const [cles, faire] of [[bornes("part_bounds"), seance], [bornes("set_bounds"), serie]]) {
    for (const [k, [min, max, entier]] of Object.entries(cles)) {
      for (const n of [min, max]) assert.ok(S.valide(faire({ [k]: n })), `${k} = ${n}`);
      for (const n of [min - (entier ? 1 : 0.0001), max + (entier ? 1 : 0.0001)]) assert.ok(!S.valide(faire({ [k]: n })), `${k} = ${n}`);
      assert.equal(S.valide(faire({ [k]: min + 0.5 })), !entier, `${k} entier`);
    }
    assert.ok(!S.valide(faire({ inconnu: 1 })));
  }
});

test("ce qui reste d'un modèle supprimé dure ce que disent la migration, la matrice et la politique", () => {
  const regles = [...migration.matchAll(/\('(\w+_removed)', 'private\.\w+', 'updated_at', interval '(\d+) days', 'removed'/g)];
  assert.equal(regles.length, 2);
  const matrice = lire("docs/DATA_RETENTION.md").split("\n"), politique = lire("legal_privacy.html").replace(/\u00a0|&nbsp;/g, " ");
  for (const [, id, jours] of regles) assert.equal(matrice.find((l) => l.startsWith(`| \`${id}\``))?.split("|")[3].trim(), `${jours} jours`, id);
  assert.ok(politique.includes(`il reste ${regles[0][2]} jours son identifiant et la date, sans son contenu`));
});
