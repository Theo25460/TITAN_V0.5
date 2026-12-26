// Mission, « Où va chaque fonction », lignes X : ce qui a quitté l'écran garde sa donnée et sa règle sur le serveur.
// Table complète : docs/human-design-iii/FONCTIONS.md. Le serveur n'est jamais appelé ici : on lit les migrations et le code livré.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const racine = new URL("../", import.meta.url), lire = (f) => readFileSync(new URL(f, racine), "utf8");
const sansNotes = (sql) => sql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
const migrations = readdirSync(new URL("supabase/migrations/", racine)).filter((f) => f.endsWith(".sql")).sort().map((f) => sansNotes(lire(`supabase/migrations/${f}`)));
const base = migrations.join("\n");
const fichiers = (dossier, fin) => readdirSync(new URL(dossier, racine), { recursive: true }).map(String).filter((f) => fin.test(f)).map((f) => `${dossier}${f}`);

const RETIREES = {
  "Vue aventure, Voies, Écho, Élan": { tables: ["titan_live_voies", "titan_live_missions", "titan_live_finds", "titan_live_settlements", "titan_live_wallets", "titan_live_collection"], regles: ["titan_live_settle_v1", "titan_live_world_v1"] },
  "Intention du jour": { tables: ["titan_daily_intents", "titan_intent_cheers"], regles: ["titan_intent_set_v1", "titan_intent_done_v1", "titan_intent_clear_v1", "titan_intents_v1", "titan_intent_cheer_v1"] },
  "Factions": { tables: ["titan_factions", "titan_faction_members"], regles: ["titan_faction_v1", "titan_faction_choose_v1"] },
};
for (const [nom, { tables, regles }] of Object.entries(RETIREES)) test(`${nom} : les tables et les fonctions du serveur existent toujours`, () => {
  for (const t of tables) {
    assert.match(base, new RegExp(`create table (if not exists )?private\\.${t}\\b`, "i"), `${t} est créée`);
    assert.doesNotMatch(base, new RegExp(`(drop table|truncate)[^;]*\\b${t}\\b`, "i"), `${t} n'est ni retirée ni vidée`);
  }
  for (const f of regles) {
    assert.match(base, new RegExp(`create (or replace )?function public\\.${f}\\(`, "i"), `${f} est créée`);
    assert.match(base, new RegExp(`grant execute on function[^;]*public\\.${f}\\([^;]*to[^;]*authenticated`, "i"), `${f} répond à un compte connecté`);
    assert.doesNotMatch(base, new RegExp(`drop function[^;]*\\b${f}\\b`, "i"), `${f} n'est pas retirée`);
  }
});
test("Intention du jour : la personne la retrouve encore dans l'export de ses données", () => {
  assert.match(base, /from private\.titan_daily_intents i where i\.user_id = p_uid/);
});
test("Intention du jour : ni page, ni script du site, ni écran de l'application ne la demande ni ne l'écrit", () => {
  const site = [...readdirSync(racine).map(String).filter((f) => f.endsWith(".html")), ...fichiers("js/", /\.js$/)];
  const ecrans = fichiers("mobile/src/", /\.tsx?$/).filter((f) => f !== "mobile/src/data/api.ts");
  assert.ok(site.length > 100 && ecrans.length > 100, "les fichiers sont lus");
  assert.deepEqual(site.filter((f) => /titan_intents?_/.test(lire(f))), []);
  assert.deepEqual(ecrans.filter((f) => /titan_intents?_|\b(fetchIntents|intentSet|intentDone|intentCheer)\b/.test(lire(f))), []);
});
