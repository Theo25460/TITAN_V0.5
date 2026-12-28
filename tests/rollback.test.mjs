// Every package production does not have yet can be undone: one file each, tools/db/rollback/<package>.sql. What the files do is proved on a local
// Postgres by tools/db/rollback/run.sh (job « rollback » of ci.yml); this test holds what can be read without a database.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { BUNDLES, fileOf } from "../tools/db/v2-canonical.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const pending = BUNDLES.filter((b) => !b.applied);
const of = (b) => `tools/db/rollback/${b.name}.sql`;

test("each package not applied has its own way back, in one guarded transaction", () => {
  assert.ok(pending.length > 0, "nothing left to apply: this test and tools/db/rollback can go");
  for (const b of pending) {
    assert.ok(existsSync(new URL(`../${of(b)}`, import.meta.url)), `${of(b)} is missing: see tools/db/rollback/README.md`);
    const sql = read(of(b)), code = sql.replace(/^--.*$/gm, "");
    for (const word of ["Undoes the package", "Lost:", "Kept:"]) assert.ok(sql.includes(word), `${of(b)} says « ${word} »`);
    assert.match(code.trim(), /^begin;\nset local lock_timeout = '5s';/, `${of(b)} opens its transaction first`);
    assert.match(code.trim(), /notify pgrst, 'reload schema';\ncommit;$/, `${of(b)} closes it last`);
    assert.equal(code.match(/^(begin|commit);$/gm).length, 2, `${of(b)} is one transaction`);
    assert.ok(code.indexOf("NOT_APPLIED") > 0 && code.indexOf("NOT_APPLIED") < code.search(/^(drop|create|alter|update|grant|delete)/im), `${of(b)} refuses before it changes anything`);
    // Left in the registry, the package could never be applied again.
    const forgotten = /delete from supabase_migrations\.schema_migrations where version in \(([^)]*)\)/.exec(code)?.[1].match(/\d{14}/g);
    assert.deepEqual(forgotten, b.migrations.map((m) => m.version), `${of(b)} takes its own migrations out of the registry, all of them and no other`);
  }
});

test("no file belongs to a package already applied, or to none", () => {
  const names = readdirSync(new URL("../tools/db/rollback/", import.meta.url)).filter((f) => /^v2-/.test(f)).sort();
  assert.deepEqual(names, pending.map((b) => `${b.name}.sql`).sort());
});

test("what athletes wrote is only erased by a line the owner has to open", () => {
  for (const b of pending) for (const line of read(of(b)).split("\n").filter((l) => /^drop table/.test(l))) {
    assert.doesNotMatch(line, /titan_session_templates|titan_custom_exercises|atlas_|titan_private_zones|titan_followed_stretches|titan_zone_key|titan_lab_layouts|titan_shield_erasures|titan_crew_|titan_outing|titan_session_proposals|titan_moment_replies|titan_sport_profiles|titan_notice_prefs/, `${of(b)}: ${line}`);
  }
  assert.doesNotMatch(read("tools/db/rollback/v2-21.sql"), /^(--ERASE )?.*drop table[^;]*titan_zone_key/m, "a new key would shift the same home another way: two shifts narrow the search");
});

test("the migrations, the READMEs and the guide all send to these files, and nowhere else", () => {
  const guide = read("docs/human-design-iii/PUBLICATION.md");
  const counts = guide.match(/\*\*(\d+) migrations, non appliquées\*\*, en (\d+) paquets/);
  assert.deepEqual(counts?.slice(1).map(Number), [pending.flatMap((b) => b.migrations).length, pending.length], "« Base de données » of PUBLICATION.md counts the migrations and the packages not applied");
  for (const b of pending) {
    for (const m of b.migrations) {
      const said = read(`supabase/migrations/${fileOf(m)}`).split("\n").filter((l) => /^-- *(Rollback|Retour arrière)\b/i.test(l));
      assert.deepEqual(said.map((l) => l.includes(of(b))), [true], `${fileOf(m)}: one line, « Rollback: ${of(b)} »`);
    }
    const readme = read(`supabase/release-${b.name}/README.md`);
    assert.ok(readme.includes(`\`${of(b)}\``) && !readme.includes("avec les instructions « Rollback »"), `the README of ${b.name} gives the file`);
    assert.ok(guide.slice(guide.indexOf("### Retirer un paquet")).includes(`| \`${b.name}\` |`), `« Retirer un paquet » of PUBLICATION.md has a line for ${b.name}`);
  }
});

test("the same job rehearses every package on a replica of production, and a failure says what to complete", () => {
  const ci = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8"), job = ci.slice(ci.indexOf("\n  rollback:\n"));
  assert.match(job, /run: bash tools\/db\/v2-replica-rehearsal\.sh/);
  assert.match(job, /apt-get install -y --no-install-recommends python3/, "the Postgres image has no Python");
  const repetition = readFileSync(new URL("../tools/db/v2-replica-rehearsal.py", import.meta.url), "utf8");
  const conseils = repetition.split("todo='").slice(1).map((c) => c.slice(0, c.indexOf("')")));
  for (const liste of ["ADDED", "REWRITTEN", "INTENDED", "ANON_ON_PURPOSE", "RULES_OF_R4"]) assert.ok(conseils.some((c) => c.includes(liste)), `${liste}: a failure says when to complete it`);
});
