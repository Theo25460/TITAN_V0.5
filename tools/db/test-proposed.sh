#!/usr/bin/env bash
# Replay the PROPOSED migrations (supabase/proposed/*.sql, not applied anywhere) on a throwaway local Postgres built from the production
# structure snapshot plus every canonical migration, run each one twice (they must be idempotent), run their tests
# (supabase/proposed/tests/*.sql), then run the canonical SQL tests again to prove the proposals break nothing that exists.
# Usage: tools/db/test-proposed.sh [file-prefix ...]   (default: every proposed migration). Never touches production.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PORT="${PGPORT_TEST:-54329}"
DIR="${TITAN_PG_DIR:-/tmp/titan-pg}"
DB="titan_test_$$"
if ! "$PGBIN/pg_isready" -h "$DIR" -p "$PORT" >/dev/null 2>&1; then
  rm -rf "$DIR"; mkdir -p "$DIR"
  id postgres >/dev/null 2>&1 || useradd -m postgres
  chown postgres:postgres "$DIR"
  su postgres -c "$PGBIN/initdb -D $DIR/data -A trust -U postgres >/dev/null && $PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR -c fsync=off' -l $DIR/log.txt start >/dev/null"
  sleep 2
fi
PSQL=("$PGBIN/psql" -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -d postgres -c "create database $DB" >/dev/null
# Production (Supabase) runs in UTC and several canonical tests assume it; a developer machine may not.
"${PSQL[@]}" -d postgres -c "alter database $DB set timezone to 'UTC'" >/dev/null
trap '"${PSQL[@]}" -d postgres -c "drop database if exists $DB" >/dev/null 2>&1 || true' EXIT
echo "Disposable PostgreSQL server_version_num=$("${PSQL[@]}" -d "$DB" -At -c "show server_version_num")"
run() { echo "  · $(basename "$1")"; "${PSQL[@]}" -d "$DB" -f "$1" 2>&1 | { grep -v -E 'NOTICE:|^$' || true; }; return "${PIPESTATUS[0]}"; }
quiet() { "${PSQL[@]}" -d "$DB" -f "$1" >/dev/null 2>&1; }
echo "Baseline and canonical migrations"
quiet "$ROOT/tools/db/supabase-shim.sql"
for f in "$ROOT"/tools/db/baseline/*.sql; do quiet "$f"; done
for f in "$ROOT"/supabase/migrations/*.sql; do
  v="$(basename "$f" | cut -d_ -f1)"; [[ "$v" < "20261005150000" ]] && continue; quiet "$f" || { echo "canonical migration failed: $f"; exit 1; }
done
echo "Proposed migrations (each one twice, in one transaction each)"
shopt -s nullglob
for f in "$ROOT"/supabase/proposed/*.sql; do
  if (( $# )); then keep=0; for p in "$@"; do [[ "$(basename "$f")" == "$p"* ]] && keep=1; done; (( keep )) || continue; fi
  for pass in 1 2; do
    echo "  · $(basename "$f") (pass $pass)"
    "${PSQL[@]}" -d "$DB" --single-transaction -f "$f" 2>&1 | { grep -v -E 'NOTICE:|^$' || true; }
    [[ "${PIPESTATUS[0]}" == 0 ]] || { echo "proposed migration failed: $f"; exit 1; }
  done
done
echo "Tests of the proposed migrations"
for f in "$ROOT"/supabase/proposed/tests/*.sql; do
  if (( $# )); then keep=0; for p in "$@"; do [[ "$(basename "$f")" == *"${p#*_}"* || "$(basename "$f")" == "$p"* ]] && keep=1; done; (( keep )) || true; fi
  run "$f" || { echo "FAILED: $f"; exit 1; }
done
echo "Canonical SQL tests, replayed on top of the proposals"
fail=0
for f in "$ROOT"/sql/tests/300_*.sql; do
  if ! "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>"$DIR/last-test.err"; then echo "  ✗ $(basename "$f")"; head -3 "$DIR/last-test.err"; fail=$((fail+1)); fi
done
count=$(ls "$ROOT"/sql/tests/300_*.sql | wc -l)
echo "canonical tests: $((count-fail))/$count passed"
[[ "$fail" == 0 ]] || exit 1
echo "OK"
