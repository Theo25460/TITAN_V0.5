// N6 : la règle du passage existe deux fois, dans js/core/atlas-passage.js (ce que l'écran montre tout de suite) et dans la migration (ce que le
// serveur décide). Ici, on refuse que l'une change sans l'autre ; les mêmes reprises sont rejouées par le serveur dans « pnpm run test:db ».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MIGRATION, REGLE, SORTIE, essai, parties } from "../tools/atlas/parite-passage.mjs";
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), sql = lire(MIGRATION);

test("la migration porte la règle du passage telle que l'écran l'applique", () => {
  const dite = sql.match(/\$rule\$([\s\S]*?)\$rule\$/)[1];
  assert.deepEqual(JSON.parse(dite), REGLE, "tools/atlas/parite-passage.mjs donne la règle à recopier");
});

test("les reprises comparées sont à jour et couvrent chaque nombre de balises, le pont offert et une partie déjà commencée", () => {
  assert.equal(essai(), lire(SORTIE), "node tools/atlas/parite-passage.mjs, puis pnpm run test:db");
  const p = parties(), coups = p.jeux.flatMap((x) => x.coups);
  assert.deepEqual([...new Set(p.reprises.map((r) => r[1].mondes.aube?.n ?? 0))].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(p.reprises.some((r) => r[1].gardiens) && p.reprises.some((r) => r[0].regions.aube.faits["ouvrage.pont"] === "pierre"));
  for (const choix of ["pierre", "cordes", "bois"]) assert.ok(coups.some((c) => c[1] === "ok" && c[0].ouvrage === "pont" && c[0].choix === choix), `le pont en ${choix}`);
  assert.ok(coups.some((c) => c[1] === "ATLAS_DEJA" && c[0].ouvrage === "pont") && coups.some((c) => c[1] === "ATLAS_CHOIX" && c[0].ouvrage === "pont") && coups.length > 800);
});

test("la migration n'ouvre rien, ne touche à aucune ligne de l'ancienne Aventure et ne crée aucune table", () => {
  assert.match(sql.split("\n")[0], /NOT APPLIED: owner's approval required/);
  assert.doesNotMatch(sql, /titan_feature_flags\b|create table|drop (?:table|column|function)|alter table/i);
  for (const [, table] of sql.matchAll(/(?:insert into|update|delete from) (\w+\.\w+)/g)) assert.ok(["private.atlas_events", "private.atlas_state"].includes(table), table);
  assert.doesNotMatch(sql, /delete from|truncate/i);
  assert.equal([...sql.matchAll(/not private\.titan_flag_on\('screens\.atlas'\)/g)].length, 2, "la fonction ouverte aux joueurs, et la règle d'une journée pour un seul monde");
});
