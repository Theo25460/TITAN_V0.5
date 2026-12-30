// Les règles du village existent deux fois : js/core/village-moteur.js (ce que l'écran montre tout de suite) et la migration (ce que le serveur décide).
// Les mêmes parties sont rejouées par le serveur dans « pnpm run test:db » : ici, on vérifie qu'elles sont à jour et qu'elles passent partout.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MIGRATION } from "../tools/build-village.mjs";
import { SORTIE, V, essai, parties } from "../tools/village/parite.mjs";
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), sql = lire(MIGRATION);

test("les parties comparées sont à jour, longues, et passent par chaque geste et chaque refus", () => {
  const p = parties();
  assert.equal(essai(p), lire(SORTIE), "node tools/village/parite.mjs, puis pnpm run test:db");
  const coups = p.flatMap((x) => x.coups), reussis = new Set(coups.filter((c) => c[1] === "ok" && c[0].v).map((c) => c[0].v));
  assert.ok(coups.length > 4000);
  // « visite » ne change rien par lui-même : c'est la relecture du jour qui compte, et elle est dans chaque partie.
  assert.deepEqual(Object.keys(V.GESTES).filter((v) => v !== "visite" && !reussis.has(v)), [], "gestes jamais réussis");
  const evenements = new Set(coups.flatMap((c) => c[3] || []).map((e) => e.type));
  for (const type of ["gain", "habitant", "annonce", "aventurier", "quete", "entraide", "fin", "page rare", "regarder"]) assert.ok(evenements.has(type), type);
  assert.ok(p.some((x) => x.debut.paye === null) && p.some((x) => x.debut.paye > x.debut.ouvert) && p.some((x) => x.debut.paye && x.debut.paye <= x.debut.ouvert), "avant, pendant et après le lundi des pièces");
});

test("chaque refus du serveur existe dans le moteur, et l'inverse", () => {
  const serveur = new Set([...sql.matchAll(/titan_village_refuse\('([A-Z_]+)'\)/g)].map((m) => m[1])), rencontres = new Set(parties().flatMap((x) => x.coups.map((c) => c[1])));
  rencontres.delete("ok");
  assert.deepEqual([...rencontres].filter((c) => !serveur.has(c)), []);
  assert.deepEqual([...serveur].filter((c) => !rencontres.has(c)), [], "des refus jamais rencontrés dans les parties");
});

test("la migration n'ouvre rien et ne copie aucun solde", () => {
  assert.match(sql.split("\n")[0], /PREPARED, NOT APPLIED: owner's approval required/);
  assert.doesNotMatch(sql, /insert into private\.titan_feature_flags/);
  assert.match(sql, /insert into private\.village_settings \(only_line\) values \(true\)/, "aucune date de paiement");
  const tables = [...sql.matchAll(/create table if not exists private\.(village_\w+)/g)].map((m) => m[1]);
  assert.equal(tables.length, 5);
  for (const nom of tables) assert.ok(sql.includes(`alter table private.${nom} enable row level security`), nom);
  assert.match(sql, /not state \? 'pieces'/);
  for (const nom of ["titan_village_v1", "titan_village_act_v1", "titan_village_seen_v1", "titan_village_journal_v1", "titan_village_memory_v1"]) assert.match(sql, new RegExp(`function public\\.${nom}[^$]*\\$function\\$[^$]*private\\.titan_village_enter\\(\\)`), `${nom} passe par la porte commune`);
  assert.match(sql, /not private\.titan_flag_on\('screens\.village'\)/);
});
