// Écrit les règles de la région 1 (js/core/atlas-aube.js, sans la géométrie de la carte) dans la migration de l'Atlas.
//   node tools/build-atlas-sql.mjs           → met la migration à jour (tant qu'elle n'est pas appliquée)
//   node tools/build-atlas-sql.mjs --check   → refuse une différence (lancé par tests/atlas-parite.test.mjs)
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { sansSuite } from "./atlas/controle.mjs";
const require = createRequire(import.meta.url), RACINE = fileURLToPath(new URL("..", import.meta.url));
export const MIGRATION = "supabase/migrations/20270105010100_atlas.sql";
const DEBUT = "-- BEGIN GENERATED SEED (tools/build-atlas-sql.mjs)\n", FIN = "-- END GENERATED SEED";

export function regles() {
  const { carte, ...pack } = require("../js/core/atlas-aube.js"), oublies = sansSuite({ ...pack, carte });
  if (oublies.length) throw new Error(`Choix payants sans suite : ${oublies.join(", ")}`);
  return pack;
}
export function avecRegles(sql) {
  const pack = regles(), json = JSON.stringify(pack);
  if (json.includes("$atlas$")) throw new Error("Le paquet contient le délimiteur SQL");
  const i = sql.indexOf(DEBUT), j = sql.indexOf(FIN);
  if (i < 0 || j < i) throw new Error("Repères introuvables dans la migration");
  // Une ligne par rubrique du paquet : une correction se relit dans un différentiel.
  const lignes = Object.entries(pack).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n");
  return `${sql.slice(0, i)}${DEBUT}insert into private.atlas_packs (region, version, pack) values ('${pack.id}', ${pack.version}, $atlas${"$"}{${lignes}}$atlas${"$"}::jsonb)
  on conflict (region, version) do nothing;
${sql.slice(j)}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const avant = readFileSync(RACINE + MIGRATION, "utf8"), apres = avecRegles(avant);
  if (process.argv.includes("--check")) {
    if (avant !== apres) { console.error(`${MIGRATION} n'est plus à jour : node tools/build-atlas-sql.mjs`); process.exit(1); }
    console.log(`${MIGRATION} est à jour`);
  } else { writeFileSync(RACINE + MIGRATION, apres); console.log(`${MIGRATION} écrite`); }
}
