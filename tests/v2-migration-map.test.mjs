// V2.0 (A2) — the canonical sequence of the future migrations: unique versions that no lot branch ever used, in the order the SQL
// object matrix requires, bodies identical to the lots' files except the listed edits, nothing applied in production renamed or
// edited, and the map old SHA/name → new file/version kept in step with the tree.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { test } from "node:test";
import { ALL, BUNDLES, OLD_VERSIONS, PRODUCTION_HEAD, REGISTRY, MAIN_SHA, computeMap, fileOf } from "../tools/db/v2-canonical.mjs";
import { BUNDLES as PROD } from "../tools/db/build-production-bundle.mjs";

const root = new URL("../", import.meta.url);
const migrations = readdirSync(new URL("supabase/migrations/", root)).filter((f) => /^\d{14}_.+\.sql$/.test(f)).sort();
const git = (...a) => execFileSync("git", a, { cwd: root.pathname, encoding: "utf8", maxBuffer: 1 << 28 });
// Two tests read commits the last 50 do not hold. A session often gets a partial clone: they are then skipped and say how to run them, instead
// of failing for a reason that is not in the code. Never in CI, which fetches the whole history (tests/ci-config.test.mjs).
const skip = !process.env.CI && git("rev-parse", "--is-shallow-repository").trim() === "true"
  && "partial clone: the old commits are missing. Run git fetch --unshallow, then this test again";

test("canonical versions are unique, above production, never an old lot version, and increase in package order", () => {
  const versions = ALL.map((m) => m.version);
  assert.equal(new Set(versions).size, versions.length, "a canonical version is used twice");
  assert.deepEqual([...versions].sort(), versions, "versions must increase in the order of the packages");
  for (const m of ALL) {
    assert.ok(m.version > PRODUCTION_HEAD, `${m.file} is not above the production head`);
    assert.ok(!OLD_VERSIONS.includes(m.version), `${m.file} reuses a version a lot branch used`);
    // A number production's registry already holds cannot be chosen again: only those of the registered eight escape the rule.
    if (!m.registered) assert.notEqual(m.version.slice(10, 12), "00", `${m.file}: canonical versions have non-zero minutes`);
  }
  for (const v of OLD_VERSIONS) assert.equal(v.slice(10), "0000", `old version ${v} was expected to end in 0000`);
  assert.equal(new Set(BUNDLES.map((b) => b.name)).size, BUNDLES.length);
});

test("no two migration files share a version, and no old lot file name is left", () => {
  const seen = new Map();
  for (const f of migrations) {
    const v = f.slice(0, 14);
    assert.ok(!seen.has(v), `${f} and ${seen.get(v)} share version ${v}`);
    seen.set(v, f);
  }
  for (const m of ALL.filter((x) => x.old)) assert.ok(!migrations.includes(m.old), `${m.old} must be renamed ${m.file}`);
  const unknown = migrations.filter((f) => f.slice(0, 14) > PRODUCTION_HEAD && !ALL.some((m) => m.file === f));
  assert.deepEqual(unknown, [], "a future migration is not in the canonical plan (tools/db/v2-canonical.mjs)");
});

// The eight files kept in supabase/proposed until R4 (25 December 2026) are in production's registry under these very numbers since 9 December
// 2026 (docs/v2/e-final/e5/FINAL_TEST_REPORT.md). Their contents are pinned here: they were moved, not edited, and must never change.
const REGISTERED = {
  "20261207110100_guild_message_report.sql": "fa72e01331183ac02367544f751c74b87831d3e416bb6426fa1563278c7029bf",
  "20261208090000_d1_index_housekeeping.sql": "66e76bc93e2affac09532d2466217a7587ea0c363aef192e9deac69fd78445bf",
  "20261208150000_d1_sports_catalog_version.sql": "f79f44e0ed3fc8205d87a44895547ad2703b0fcdb5c836329cf92bbb0face7db",
  "20261208210000_e3_app_store_billing.sql": "8617b661c919bb5050ac4910a02ac03f2e2995bc571975131a8cf8596760426c",
  "20261208220000_e3_content_moderation.sql": "bdcfcf1318ceed7bbd2bf584adaa88fa59d3b1e9cd0d82e34b7423c9fae1bc46",
  "20261208230000_e3_ad_reward.sql": "d1ff1a0d279ff7f3c0581e752dda9542182e5695f57f58e0cc9db3dab7129eab",
  "20261209140000_e4_daily_activity_batch.sql": "ecd9f1e85679bf7d796f8a1275f26ccc59de6cd8be96d735c485239c8490ed7e",
  "20261209180000_e4_cordee_suite_respond.sql": "6d1d00e489fde20a678f0332c0df9dd40e9643f6642d711ab4fc46eb371d60c2",
};
test("the migrations the owner applied on 9 December 2026 are filed under production's own numbers, unchanged", () => {
  assert.deepEqual(ALL.filter((m) => m.registered).map((m) => m.file), Object.keys(REGISTERED));
  for (const [file, sha] of Object.entries(REGISTERED)) {
    assert.equal(createHash("sha256").update(readFileSync(new URL(`supabase/migrations/${file}`, root))).digest("hex"), sha, `${file} is applied in production: it must never change`);
    assert.ok(!existsSync(new URL(`supabase/proposed/${file}`, root)), `${file} is left twice in the tree`);
  }
  // 177 migrations, head 20261209180000: what the owner's reading of the registry gives, and what this folder holds up to that head.
  assert.deepEqual(REGISTRY, { migrations: 177, head: "20261209180000" });
  assert.equal(migrations.filter((f) => f.slice(0, 14) <= REGISTRY.head).length, REGISTRY.migrations);
  const applied = BUNDLES.filter((b) => b.applied);
  assert.equal(applied.at(-1).migrations.at(-1).version, REGISTRY.head, "the applied packages end at the registry head");
  assert.deepEqual(BUNDLES.slice(0, applied.length), applied, "no waiting package before an applied one");
});

test("a package says in its first line whether it is applied", () => {
  for (const b of BUNDLES) {
    const readme = readFileSync(new URL(`supabase/release-${b.name}/README.md`, root), "utf8");
    assert.match(readme.split("\n")[0], b.applied ? / — APPLIQUÉ LE 09\/12\/2026$/ : / — NON APPLIQUÉ$/, b.name);
    assert.equal(readme.includes("Aucune application en production"), !b.applied, b.name);
  }
});

test("every migration already in production's registry is unchanged since main", { skip }, () => {
  const atMain = git("ls-tree", "-r", MAIN_SHA, "supabase/migrations/").trim().split("\n").map((l) => { const [meta, path] = l.split("\t"); return [path, meta.split(" ")[2]]; });
  const now = new Map(git("ls-tree", "-r", "HEAD", "supabase/migrations/").trim().split("\n").map((l) => { const [meta, path] = l.split("\t"); return [path, meta.split(" ")[2]]; }));
  for (const [path, blob] of atMain) {
    if (path.slice(20, 34) > PRODUCTION_HEAD) continue;
    assert.equal(now.get(path), blob, `${path} is applied in production: it must never change`);
    assert.equal(execFileSync("git", ["hash-object", path], { cwd: root.pathname, encoding: "utf8" }).trim(), blob, `${path} changed in the working tree`);
  }
});

test("the map describes the present files; only the lots' old bodies need the whole history", () => {
  const present = ({ migrations: list, ...rest }) => ({ ...rest, migrations: list.map(({ identical, old: { blob, sha256, ...old }, ...m }) => ({ ...m, old })) });
  assert.deepEqual(present(JSON.parse(readFileSync(new URL("tools/db/v2-migration-map.json", root), "utf8"))), present(computeMap()), "run node tools/db/v2-canonical.mjs map");
});

test("the map is up to date and every present body is the lot's file, byte for byte, unless an edit is declared", { skip }, () => {
  const computed = computeMap();
  assert.deepEqual(JSON.parse(readFileSync(new URL("tools/db/v2-migration-map.json", root), "utf8")), computed, "run node tools/db/v2-canonical.mjs map");
  for (const e of computed.migrations.filter((x) => x.new.present && !x.written_by_a2)) {
    assert.ok(e.old.blob, `${e.old.file}: the lot SHA ${e.old.source_sha} is not available (git fetch)`);
    if (e.edit) assert.equal(e.identical, false, `${e.new.file} declares an edit but is identical`);
    else assert.equal(e.identical, true, `${e.new.file} differs from ${e.old.file} at ${e.old.source_sha} without a declared edit`);
  }
});

test("each canonical package is generated, chained on the production head and documented with every lot README it replaces", () => {
  const v2 = Object.entries(PROD).filter(([n]) => n.startsWith("v2-"));
  const present = BUNDLES.filter((b) => b.migrations.every((m) => migrations.includes(fileOf(m))));
  assert.deepEqual(v2.map(([n]) => n), present.map((b) => b.name));
  assert.equal(v2[0]?.[1].after, PRODUCTION_HEAD);
  assert.deepEqual(v2[0]?.[1].before, PROD.v20.expected, "the first package must expect the state v20 leaves (measured on the replica)");
  for (const b of present) {
    const readme = readFileSync(new URL(`supabase/release-${b.name}/README.md`, root), "utf8");
    for (const m of b.migrations.filter((x) => x.old)) {
      assert.ok(readme.includes(`### ${m.lot} — \`supabase/${m.oldPackage.split(" ")[0]}/README.md\``), `${b.name}: README of ${m.lot} not carried over`);
      assert.ok(readme.includes(m.old) && readme.includes(fileOf(m)));
    }
  }
  // the lot packages are gone from the tree (retrieve them with git show <lot sha>:supabase/<package>/)
  for (const d of readdirSync(new URL("supabase/", root))) assert.ok(!/^release-(v2[1-9]|v19\d|partage)$/.test(d), `obsolete lot package ${d} still in the tree`);
});
