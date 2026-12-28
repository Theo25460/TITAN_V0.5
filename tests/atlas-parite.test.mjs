// Les règles de l'Atlas existent deux fois : js/core/atlas-moteur.js (ce que l'écran montre tout de suite) et la migration (ce que le serveur
// décide). Ici, on refuse que l'une change sans l'autre ; le même jeu de parties est rejoué par le serveur dans « pnpm run test:db ».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MIGRATION, avecRegles } from "../tools/build-atlas-sql.mjs";
import { PARTIE, SORTIE, essai, parties, regionEntiere } from "../tools/atlas/parite.mjs";
import { AUBE, Atlas } from "../tools/atlas/robot.mjs";
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), sql = lire(MIGRATION);

test("la migration porte les règles de la région telles que l'écran les joue", () => {
  assert.equal(avecRegles(sql), sql, "node tools/build-atlas-sql.mjs");
  assert.ok(!sql.includes('"carte":'), "la géométrie de la carte reste côté écran");
});

test("les parties comparées sont à jour, longues, et passent par toutes les réponses possibles", () => {
  assert.equal(essai(), lire(SORTIE), "node tools/atlas/parite.mjs, puis pnpm run test:db");
  assert.equal(lire(PARTIE), regionEntiere(), "la région entière des essais de l'application : node tools/atlas/parite.mjs");
  const p = parties(), coups = p.flatMap((x) => x.coups), codes = new Set(coups.map((c) => c[1]));
  assert.ok(coups.length > 2000);
  assert.deepEqual([...codes].sort(), ["ATLAS_CHOIX", "ATLAS_DEJA", "ATLAS_ELAN", "ATLAS_EPREUVE", "ATLAS_FERME", "ATLAS_INCONNU", "ATLAS_OBJET", "ok"]);
  const reussis = coups.filter((c) => c[1] === "ok" && typeof c[0] === "object").map((c) => c[0]);
  for (const v of Atlas.VERBES) assert.ok(reussis.some((x) => x.v === v), `aucune partie ne réussit « ${v} »`);
  for (const cle of ["raccourci", "libre", "serment", "vers", "chemin", "outil", "talisman", "compagnon", "cape", "aide", "nom", "savoir", "hameau"]) assert.ok(reussis.some((x) => cle in x), `aucune partie n'utilise « ${cle} »`);
  assert.ok(p.some((x) => x.coups.some((c) => c[1] === "ok" && c[0].ouvrage === "pont" && c[0].choix) && "refait" in x.fin.regions.aube.faits), "un ouvrage est refait au moins une fois");
  const tentes = reussis.filter((x) => x.v === "tenter"), scenes = new Set(reussis.filter((x) => x.v === "parler").map((x) => x.scene));
  assert.ok(tentes.length >= 20);
  assert.deepEqual(Object.keys(AUBE.scenes).filter((id) => !scenes.has(id) && !Object.values(AUBE.scenes[id].reponses).every((r) => r.construire || r.attendre)), [], "chaque scène est jouée au moins une fois");
});

test("les constantes du serveur sont celles du module", () => {
  const paliers = [0]; for (const n of Atlas.SEMAINE) paliers.push(paliers.at(-1) + n);
  assert.ok(sql.includes(`array[${paliers.join(", ")}]`), "Élan d'une semaine");
  assert.ok(sql.includes(`- ${Atlas.RETARD_JOURS}\n`), "délai de saisie");
  assert.ok(sql.includes(`v_today - ${Atlas.RELECTURE_JOURS})`), "semaines relues");
  assert.ok(sql.includes(`array['${Atlas.SAVOIRS.join("', '")}']`) || sql.includes(`('${Atlas.SAVOIRS.join("', '")}')`), "savoirs");
  assert.ok(sql.includes(`('${Atlas.AIDES.join("', '")}')`), "aides de marche");
  assert.ok(sql.includes(`('${Atlas.VERBES.join("', '")}')`), "verbes");
  assert.ok(sql.includes(`char_length(v_value) > ${Atlas.NOM_MAX}`), "longueur du nom");
});

test("la migration n'ouvre rien : aucun drapeau, aucune table lisible, un en-tête qui le dit", () => {
  assert.match(sql.split("\n")[0], /NOT APPLIED: owner's approval required/);
  assert.doesNotMatch(sql, /insert into private\.titan_feature_flags/);
  assert.equal([...sql.matchAll(/create table if not exists private\.atlas_\w+/g)].length, 6);
  assert.equal([...sql.matchAll(/not private\.titan_flag_on\('screens\.atlas'\)/g)].length, 2);
  for (const [, nom] of sql.matchAll(/create table if not exists private\.(atlas_\w+)/g)) {
    assert.ok(sql.includes(`alter table private.${nom} enable row level security`), nom);
    if (!["atlas_packs", "atlas_works"].includes(nom)) assert.match(sql, new RegExp(`${nom} \\([^;]*user_id uuid (?:not null|primary key) references auth\\.users \\(id\\) on delete cascade`), `${nom} part avec le compte`);
  }
});
