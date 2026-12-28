// Les bases jetables des essais SQL n'attendent pas le disque (fsync=off). Cette option ne doit jamais toucher une autre base : le script ne démarre
// qu'une base qu'il a créée lui-même, dans /tmp/titan-pg…, et refuse tout le reste avant la moindre commande. Postgres est remplacé ici par des leurres.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const ROOT = new URL("..", import.meta.url).pathname, leurres = mkdtempSync(join(tmpdir(), "leurres-")), journal = join(leurres, "journal.txt"), dossiers = [];
for (const nom of ["pg_isready", "initdb", "pg_ctl", "su", "id", "chown", "useradd"]) {
  // « su postgres -c "…" » joue la commande ; pg_isready répond « personne », sauf demande contraire ; initdb crée le dossier, comme le vrai.
  const suite = { su: 'bash -c "$3"', pg_isready: "exit ${PRET:-2}", initdb: 'mkdir -p "$2"' }[nom] ?? "exit 0";
  writeFileSync(join(leurres, nom), `#!/usr/bin/env bash\necho "${nom} $*" >> "${journal}"\n${suite}\n`); chmodSync(join(leurres, nom), 0o755);
}
after(() => { for (const d of [leurres, ...dossiers]) rmSync(d, { recursive: true, force: true }); });
const lancer = (dossier, port = "54399", garder = "", env = {}) => {
  writeFileSync(journal, "");
  const r = spawnSync("bash", ["-c", 'set -euo pipefail; sleep() { :; }; source "$1"; throwaway_postgres "$2" "$3" "$4"', "bash", join(ROOT, "tools/db/throwaway-postgres.sh"), dossier, port, garder], { encoding: "utf8", env: { ...process.env, ...env, PGBIN: leurres, PATH: `${leurres}:${process.env.PATH}` } });
  return { code: r.status, dit: r.stderr, commandes: readFileSync(journal, "utf8") };
};
const libre = () => { const d = `/tmp/titan-pg-essai-${process.pid}-${dossiers.length}`; dossiers.push(d); return d; };

test("une adresse qui n'est pas celle d'une base jetable est refusée avant toute commande", () => {
  for (const d of ["db.exemple.fr", "127.0.0.1", "", "/var/lib/postgresql/17/main", "/tmp", "/tmp/autre", "/tmp/titan-pg/../../var/lib/postgresql", "/tmp/titan-pg; echo non", "tmp/titan-pg"]) {
    const r = lancer(d); assert.equal(r.code, 1, `« ${d} »`); assert.match(r.dit, /^Refused/); assert.equal(r.commandes, "", `« ${d} » : rien n'est lancé`);
  }
  for (const port of ["", "54399 -c x=y", "abc"]) { const r = lancer("/tmp/titan-pg-essai", port); assert.equal(r.code, 1, `port « ${port} »`); assert.equal(r.commandes, ""); }
});

test("un lien vers un autre dossier est refusé, et ce dossier garde ses fichiers", () => {
  const ailleurs = mkdtempSync(join(tmpdir(), "ailleurs-")), lien = libre(); dossiers.push(ailleurs); writeFileSync(join(ailleurs, "garde"), "1"); symlinkSync(ailleurs, lien);
  const r = lancer(lien); assert.equal(r.code, 1); assert.match(r.dit, /^Refused/); assert.equal(r.commandes, ""); assert.ok(existsSync(join(ailleurs, "garde")));
});

test("une base neuve est créée, marquée, puis démarrée sans attendre le disque", () => {
  const d = libre(), r = lancer(d); assert.equal(r.code, 0, r.dit);
  assert.match(r.commandes, /initdb -D \S+\/data/); assert.match(r.commandes, /pg_ctl -D \S+\/data -o -p 54399 -k \S+ -c fsync=off/);
  assert.ok(r.commandes.indexOf("initdb") < r.commandes.indexOf("pg_ctl")); assert.ok(existsSync(join(d, ".titan-throwaway")));
  const encore = lancer(d, "54399", "keep"); assert.equal(encore.code, 0, encore.dit); assert.doesNotMatch(encore.commandes, /initdb/, "gardée : ses données restent"); assert.match(encore.commandes, /fsync=off/);
});

test("une base déjà là, sans la marque, n'est ni démarrée ni effacée quand le script voulait la garder", () => {
  const d = libre(); mkdirSync(join(d, "data"), { recursive: true }); writeFileSync(join(d, "data", "PG_VERSION"), "17");
  const r = lancer(d, "54399", "keep"); assert.equal(r.code, 1); assert.match(r.dit, /^Refused/); assert.doesNotMatch(r.commandes, /pg_ctl|initdb/); assert.ok(existsSync(join(d, "data", "PG_VERSION")));
});

test("une base jetable qui tourne déjà sert telle quelle", () => {
  const r = lancer(libre(), "54399", "", { PRET: "0" }); assert.equal(r.code, 0); assert.doesNotMatch(r.commandes, /pg_ctl|initdb/);
});

test("aucun autre script ne porte l'option, sauf test-at.sh, dont le dossier sort de mktemp", () => {
  const avec = execFileSync("git", ["grep", "-l", "fsync=off", "--", "tools", ".github", "supabase", "mobile"], { cwd: ROOT, encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(avec, ["tools/db/test-at.sh", "tools/db/throwaway-postgres.sh"]);
  const at = readFileSync(join(ROOT, "tools/db/test-at.sh"), "utf8"); assert.match(at, /TITAN_PG_DIR="\$\(mktemp -d \/tmp\/titan-pg-at\.XXXXXX\)"/); assert.ok(at.indexOf("mktemp -d") < at.indexOf("fsync=off"));
});
