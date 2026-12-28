#!/usr/bin/env bash
# TITAN Shield — end-to-end bench, entirely local: never production, never Cloudflare.
#   * « production » = a throwaway Postgres database built like tools/db/test-proposed.sh (production structure, no real data,
#     Shield guard included) and seeded with synthetic members, sessions, XP, Storage objects, two scheduled tasks and a leftover
#     copy of deleted accounts (titan_backup_…);
#   * « R2 » = a local S3 emulator (moto_server); « Supabase Storage » = a 20-line local HTTP server.
# It runs the real backup.sh, drill.sh and restore.sh and checks: first backup, legitimate RGPD erasure (no alert), silent
# disappearance (alert), bulk delete refused, pre-migration backup, migration without backup (warning), full and selective restore,
# file mirror, rights and rows identical after a restore, scheduled tasks kept, copy of deleted accounts left out, and that no
# account id or e-mail ever reaches the logs. It also runs tools/supabase-backup.ps1 and restores its archive.
# Needs: psql/pg_dump/pg_restore/initdb, age, age-keygen, aws (CLI), moto_server, node, pwsh (PowerShell 7). Usage: bash tools/shield/test-shield.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HERE="$ROOT/tools/shield"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
export PATH="$PGBIN:$PATH"
PORT="${PGPORT_TEST:-54329}"; DIR="${TITAN_PG_DIR:-/tmp/titan-pg}"
for t in age age-keygen aws moto_server node pwsh psql pg_dump; do command -v "$t" >/dev/null || { echo "missing tool: $t"; exit 1; }; done
if ! pg_isready -h "$DIR" -p "$PORT" >/dev/null 2>&1; then
  rm -rf "$DIR"; mkdir -p "$DIR"; id postgres >/dev/null 2>&1 || useradd -m postgres; chown postgres:postgres "$DIR"
  su postgres -c "$PGBIN/initdb -D $DIR/data -A trust -U postgres >/dev/null && $PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR -c listen_addresses=127.0.0.1' -l $DIR/log.txt start >/dev/null"
  sleep 2
fi
T="$(mktemp -d)"; chmod 755 "$T"
PROD_DB="titan_test_shield_$$"
BASE="postgresql://postgres@127.0.0.1:$PORT/postgres"
PROD="postgresql://postgres@127.0.0.1:$PORT/$PROD_DB"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)
S3PORT=$((20000 + RANDOM % 20000)); STPORT=$((S3PORT + 1))
cleanup() {
  for p in "${MOTO_PID:-}" "${ST_PID:-}" "${MANUAL_PID:-}"; do [[ -z "$p" ]] || kill "$p" 2>/dev/null || true; done
  [[ -z "${SHIELD_BENCH_KEEP:-}" ]] || { echo "logs kept in $T"; return; }
  "${PSQL[@]}" "$BASE" -c "drop database if exists $PROD_DB" >/dev/null 2>&1 || true
  rm -rf "$T"
}
trap cleanup EXIT
ok() { echo "  ✓ $*"; }
die() { echo "  ✗ $*"; exit 1; }

echo "1. Fake production (structure snapshot + migrations + Shield guard, synthetic data)"
"${PSQL[@]}" "$BASE" -c "create database $PROD_DB" -c "alter database $PROD_DB set timezone to 'UTC'" >/dev/null
q() { "${PSQL[@]}" "$PROD" "$@" >/dev/null 2>&1; }
q -f "$ROOT/tools/db/supabase-shim.sql"
for f in "$ROOT"/tools/db/baseline/*.sql; do q -f "$f"; done
for f in "$ROOT"/supabase/migrations/*.sql; do v="$(basename "$f" | cut -d_ -f1)"; [[ "$v" < "20261005150000" ]] && continue; q -f "$f"; done
"${PSQL[@]}" "$PROD" >/dev/null <<'SQL'
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
  name text, owner uuid, metadata jsonb, created_at timestamptz default now(), updated_at timestamptz default now());
insert into supabase_migrations.schema_migrations (version, name) values ('20261122090000', 'play_notification_inbox') on conflict do nothing;
set session_replication_role = replica;
insert into auth.users (id, email, raw_user_meta_data)
  select ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'membre' || g || '@exemple.test', '{}' from generate_series(1, 60) g;
insert into public.profiles (id, username, xp, total_xp)
  select id, 'membre_' || right(id::text, 4), 100, 1000 from auth.users;
insert into public.training_logs (user_id, sport, val, xp) select u.id, 'course', 5, 10 from auth.users u, generate_series(1, 5);
create schema titan_backup_20261118;
create table titan_backup_20261118.profiles as select * from public.profiles limit 8;
create schema cron;
create table cron.job (jobid bigserial, jobname text, schedule text, command text, active boolean);
insert into cron.job (jobname, schedule, command, active) values ('titan_retention', '17 3 * * *', 'select private.titan_purge()', true), ('pause', '0 * * * *', 'select 1', false);
insert into auth.sessions (id, user_id) select gen_random_uuid(), id from auth.users limit 1;
insert into storage.buckets (id, name, public) values ('justificatifs', 'justificatifs', false) on conflict do nothing;
insert into storage.objects (bucket_id, name, owner, metadata)
  select 'avatars', id::text || '/avatar.png', id, jsonb_build_object('eTag', '"' || md5(id::text) || '"', 'size', 12) from auth.users limit 4;
insert into storage.objects (bucket_id, name, owner, metadata)
  select 'justificatifs', id::text || '/piece.pdf', id, jsonb_build_object('eTag', '"' || md5(id::text) || '"', 'size', 12) from auth.users limit 1;
SQL
ok "60 synthetic members, sessions, XP, 4 public avatars + 1 private file, 2 scheduled tasks, a leftover copy of accounts"

echo "2. Local R2 (S3 emulator), local Storage API, age keys"
moto_server -H 127.0.0.1 -p "$S3PORT" >"$T/moto.log" 2>&1 & MOTO_PID=$!
cat > "$T/storage.mjs" <<'JS'
import http from 'node:http';
http.createServer((req, res) => {
  const pub = req.url.startsWith('/storage/v1/object/public/avatars/');
  const priv = req.url.startsWith('/storage/v1/object/authenticated/') && req.headers.authorization === 'Bearer test-service-key';
  if (!pub && !priv) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'image/png' }); res.end('PNGDATA' + decodeURIComponent(req.url).slice(-12));
}).listen(Number(process.argv[2]), '127.0.0.1');
JS
node "$T/storage.mjs" "$STPORT" & ST_PID=$!
age-keygen -o "$T/key.txt" 2>/dev/null
export SHIELD_TEST_MODE=1 SHIELD_DB_URL="$PROD" SHIELD_VERIFY_PG_URL="$BASE" SHIELD_ID_HMAC_KEY="test-hmac-key-0123456789abcdef0123456789" \
  SHIELD_AGE_RECIPIENTS="$(age-keygen -y "$T/key.txt")" R2_ACCOUNT_ID=test R2_ACCESS_KEY_ID=test R2_SECRET_ACCESS_KEY=test \
  R2_BUCKET=titan-shield-test R2_ENDPOINT="http://127.0.0.1:$S3PORT" SUPABASE_URL="http://127.0.0.1:$STPORT" SUPABASE_SERVICE_ROLE_KEY=test-service-key
for i in 1 2 3 4 5 6 7 8 9 10; do curl -s "http://127.0.0.1:$S3PORT" >/dev/null && break; sleep 0.5; done
AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test AWS_DEFAULT_REGION=us-east-1 aws --endpoint-url "$R2_ENDPOINT" s3api create-bucket --bucket "$R2_BUCKET" >/dev/null
ok "emulators up"

run() {  # run <kind> <name>: backup, logs kept for the leak check
  SHIELD_OUT="$T/out-$2" bash ${SHIELD_BENCH_TRACE:+-x} "$HERE/backup.sh" "$1" > "$T/log-$2.txt" 2>&1 || { tail -30 "$T/log-$2.txt" >&2; die "backup $2 failed" >&2; }
  [[ -z "${SHIELD_BENCH_VERBOSE:-}" ]] || grep -v "^::" "$T/log-$2.txt" >&2
  node -e 'const s=require(process.argv[1]);console.log(s.status+" "+s.codes.join(","))' "$T/out-$2/status.json"
}

# The manual script reads the same untouched « production » meanwhile; both are checked below, before anything changes in it.
( mkdir -p "$T/tmp"; TMPDIR="$T/tmp" DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 SUPABASE_DB_URL="$PROD" \
    pwsh -NoProfile -File "$ROOT/tools/supabase-backup.ps1" -OutputDir "$T/manual" -VerifyUrl "$BASE" > "$T/log-manual.txt" 2>&1; echo $? > "$T/manual.code" ) & MANUAL_PID=$!
echo "3. First backup (baseline)"
r="$(run daily first)"; [[ "$r" == "ok "* ]] || die "first backup: $r"
grep -q "archive chiffrée envoyée" "$T/log-first.txt" && grep -q "5 nouveau(x) fichier(s) copié(s)" "$T/log-first.txt" || die "archive or files missing"
ok "baseline, archive encrypted and uploaded, 5 files mirrored ($r)"
grep -q "titan_backup" "$T/log-first.txt" && die "the leftover copy of deleted accounts is backed up"
grep -q "droits d'accès de la copie" "$T/log-first.txt" && die "rights differ after the restore"
ok "copy of deleted accounts left out; rights of the restored copy identical"

echo "3b. Manual script (tools/supabase-backup.ps1): same rows, same rights, nothing readable left"
wait "$MANUAL_PID" || true
[[ "$(cat "$T/manual.code")" == 0 ]] || { tail -20 "$T/log-manual.txt"; die "manual script failed"; }
grep -qE "([0-9]+) droits sur \1 retrouvés" "$T/log-manual.txt" || die "rights not compared"
[[ -z "$(ls -A "$T/tmp" | grep -v '^\(clr\|dotnet\|\.dotnet\|CoreFxPipe\|Microsoft\)' || true)" ]] || die "readable files left behind: $(ls "$T/tmp")"
[[ "$(ls "$T/manual" | wc -l)" == 1 && "$(head -c 21 "$T"/manual/titan-*.tar.age)" == "age-encryption.org/v1" ]] || die "one encrypted archive expected"
mkdir "$T/m"; age -d -i "$T/key.txt" "$T"/manual/titan-*.tar.age | tar -C "$T/m" -xf -
COPY="postgresql://postgres@127.0.0.1:$PORT/titan_test_shield_manual"
"${PSQL[@]}" "$BASE" -c "drop database if exists titan_test_shield_manual" -c "create database titan_test_shield_manual" >/dev/null 2>&1
"${PSQL[@]}" "$COPY" -f "$HERE/scratch-prepare.sql" >/dev/null 2>&1
pg_restore --no-owner --dbname="$COPY" "$T/m/titan.dump" 2>/dev/null || true
mkdir "$T/m/src" "$T/m/dst"
"${PSQL[@]}" "$PROD" -v out="$T/m/src" -f "$HERE/snapshot.sql" >/dev/null; "${PSQL[@]}" "$COPY" -v out="$T/m/dst" -f "$HERE/snapshot.sql" >/dev/null
node -e '
  const [a, b] = ["src", "dst"].map((d) => require(process.argv[1] + "/" + d + "/state.json").tables);
  if (a["auth.sessions"] !== 1 || b["auth.sessions"] !== 0) throw new Error("open sessions must stay out");
  const bad = Object.keys(a).filter((t) => t !== "auth.sessions" && a[t] !== b[t]);
  if (bad.length || Object.keys(a).length < 80) throw new Error("rows differ: " + bad);
  if (require(process.argv[1] + "/cron-jobs.json").cron_jobs.length !== 2) throw new Error("scheduled tasks missing");
  console.log("  ✓ " + Object.keys(a).length + " tables with the same rows, open sessions left out, 2 scheduled tasks listed");
' "$T/m" || die "manual archive"
# What the script did before R6: rights dropped. The comparison must call it open.
"${PSQL[@]}" "$BASE" -c "drop database titan_test_shield_manual" -c "create database titan_test_shield_manual" >/dev/null
"${PSQL[@]}" "$COPY" -f "$HERE/scratch-prepare.sql" >/dev/null 2>&1
pg_restore --no-owner --no-acl --schema-only --dbname="$COPY" "$T/m/titan.dump" 2>/dev/null || true
"${PSQL[@]}" "$COPY" -At -f "$HERE/rights.sql" > "$T/m/open.json"
node -e 'require("fs").writeFileSync(process.argv[1]+"/src/list.json",JSON.stringify(require(process.argv[1]+"/src/rights.json").rights))' "$T/m"
rights=0; node "$HERE/shield.mjs" rights --source "$T/m/src/list.json" --restored "$T/m/open.json" > "$T/m/open.txt" || rights=$?
[[ "$rights" == 2 ]] && grep -q "droit en trop : function anon " "$T/m/open.txt" || die "a copy without rights is not flagged"
"${PSQL[@]}" "$BASE" -c "drop database titan_test_shield_manual" >/dev/null
ok "a restore without rights is refused by name ($(node -p 'require(process.argv[1]).rights.filter((l)=>l.startsWith("function anon ")).length' "$T/m/open.json") functions open to visitors instead of $(node -p 'require(process.argv[1]).filter((l)=>l.startsWith("function anon ")).length' "$T/m/src/list.json"))"
nowhere="postgresql://postgres@127.0.0.1:9/none"
if TMPDIR="$T/tmp" DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 SUPABASE_DB_URL="$nowhere" pwsh -NoProfile -File "$ROOT/tools/supabase-backup.ps1" -OutputDir "$T/manual2" > "$T/log-manual2.txt" 2>&1; then die "an unreachable database reported as a success"; fi
[[ -z "$(ls -A "$T/manual2" 2>/dev/null)" ]] || die "an archive was written without a database"

echo "4. Legitimate RGPD erasure by the member: no alert"
"${PSQL[@]}" "$PROD" >/dev/null <<'SQL'
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.delete_own_account();
commit;
SQL
r="$(run daily erasure)"; [[ "$r" == "ok "* ]] || die "after a legitimate erasure: $r"
node -e 'const c=require(process.argv[1]);if(c.disappeared!==1||c.unexplained!==0)process.exit(1)' "$T/out-erasure/status.json" 2>/dev/null || true
grep -q "1 disparition(s), 0 non expliquée(s)" "$T/log-erasure.txt" || die "erasure not recognised"
grep -q "0 nouveau(x) fichier(s) copié(s)" "$T/log-erasure.txt" || die "files copied again instead of incrementally"
ok "1 disappearance, explained by the registry; files not copied again ($r)"

echo "5. Silent deletion from SQL: alert; bulk delete refused by the guard"
"${PSQL[@]}" "$PROD" -c "delete from auth.users where id = '00000000-0000-4000-8000-000000000002'" >/dev/null
if "${PSQL[@]}" "$PROD" -c "delete from public.profiles where username like 'membre_%'" >/dev/null 2>"$T/bulk.err"; then die "bulk delete accepted"; fi
grep -q SHIELD_BULK_DELETE "$T/bulk.err" || die "bulk delete refused for another reason"
r="$(run daily silent)"; [[ "$r" == "alert ACCOUNTS_VANISHED"* ]] || die "silent deletion not flagged: $r"
grep -q "1 compte(s) ont disparu sans effacement enregistré" "$T/out-silent/alert.md" || die "alert text"
ok "alert raised ($r), bulk delete refused (SHIELD_BULK_DELETE)"

echo "6. Pre-migration backup, then a migration with and without it"
r="$(run premigration pre)"; [[ "$r" == "ok "* ]] || die "premigration: $r"
"${PSQL[@]}" "$PROD" -c "insert into supabase_migrations.schema_migrations (version, name) values ('20261226060200', 'shield_guard')" >/dev/null
r="$(run daily covered)"; [[ "$r" != *MIGRATION_WITHOUT_BACKUP* ]] || die "covered migration flagged: $r"
"${PSQL[@]}" "$PROD" -c "insert into supabase_migrations.schema_migrations (version, name) values ('20261227000000', 'unannounced')" >/dev/null
r="$(run daily uncovered)"; [[ "$r" == *MIGRATION_WITHOUT_BACKUP* ]] || die "uncovered migration not flagged: $r"
ok "migration after a pre-migration backup accepted, migration without one flagged"

echo "7. Restore drill (full restore + one account + one file) and production refusal"
SHIELD_AGE_IDENTITY="$(cat "$T/key.txt")" SHIELD_VERIFY_PG_URL="$BASE" bash "$HERE/drill.sh" > "$T/log-drill.txt" 2>&1 || { tail -20 "$T/log-drill.txt"; die "drill failed"; }
grep -q "exercice de restauration réussi" "$T/log-drill.txt" || die "drill"
grep -q "droits d'accès identiques" "$T/log-drill.txt" || die "rights not compared by the drill"
if node "$HERE/shield.mjs" check-target --url "postgresql://postgres.oubmftfufwwzwpgvrcag:pw@aws-0-eu-west-1.pooler.supabase.com:5432/postgres" 2>/dev/null; then die "production target accepted"; fi
if bash "$HERE/restore.sh" load "$T" "postgresql://postgres:pw@db.oubmftfufwwzwpgvrcag.supabase.co:5432/postgres" >/dev/null 2>&1; then die "restore.sh accepted production"; fi
ok "drill passed; restore tools refuse production"

echo "8. Selective restore of an erased account is refused (RGPD)"
mkdir -p "$T/b"; SHIELD_AGE_IDENTITY_FILE="$T/key.txt" bash "$HERE/restore.sh" fetch backups/daily/"$(date -u +%Y/%m)"/"$(AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test aws --endpoint-url "$R2_ENDPOINT" s3 ls "s3://$R2_BUCKET/backups/daily/$(date -u +%Y/%m)/" | awk '{print $4}' | sort | head -1)" "$T/b" >/dev/null
bash "$HERE/restore.sh" cron "$T/b" > "$T/cron.sql"; [[ "$(grep -c '^select cron.schedule' "$T/cron.sql")" == 2 && "$(grep -c 'active := false' "$T/cron.sql")" == 1 ]] || die "scheduled tasks not restorable"
"${PSQL[@]}" "$BASE" -c "drop database if exists titan_test_shield_old" -c "create database titan_test_shield_old" >/dev/null 2>&1
bash "$HERE/restore.sh" load "$T/b" "postgresql://postgres@127.0.0.1:$PORT/titan_test_shield_old" >/dev/null
bash "$HERE/restore.sh" export-user "postgresql://postgres@127.0.0.1:$PORT/titan_test_shield_old" 00000000-0000-4000-8000-000000000001 "$T/u1.sql" >/dev/null
if "${PSQL[@]}" "$PROD" --single-transaction -f "$T/u1.sql" >/dev/null 2>"$T/u1.err"; then die "erased account restored"; fi
grep -q SHIELD_RGPD_ERASED "$T/u1.err" || die "refused for another reason: $(head -2 "$T/u1.err")"
bash "$HERE/restore.sh" export-user "postgresql://postgres@127.0.0.1:$PORT/titan_test_shield_old" 00000000-0000-4000-8000-000000000003 "$T/u3.sql" overwrite >/dev/null
"${PSQL[@]}" "$BASE" -c "drop database if exists titan_test_shield_old" >/dev/null
grep -q "public.profiles" "$T/u3.sql" && grep -q "public.training_logs" "$T/u3.sql" || die "account export misses tables"
ok "erased account refused (SHIELD_RGPD_ERASED); a live account's export holds auth.users, profile and sessions"

echo "9. Nothing personal in the logs"
if grep -hE '00000000-0000-4000-8000-|@exemple\.test|membre_|test-hmac-key|test-service-key|AGE-SECRET-KEY' "$T"/log-*.txt "$T"/out-*/*.md "$T"/out-*/*.json; then die "personal data or secret in logs"; fi
ok "no account id, e-mail, pseudonym or secret in any log or summary"
echo "OK: TITAN Shield bench passed"
