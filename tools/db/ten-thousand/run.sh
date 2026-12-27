#!/usr/bin/env bash
# F4: the permanent test at 10,000 fictitious accounts, on throwaway databases of a local Postgres. It never reaches a real server: the only address
# it knows is the local socket directory of tools/db/test-migrations.sh, and the names of its databases start with titan_test_.
# Usage: bash tools/db/ten-thousand/run.sh [accounts]      (default 10000; about a minute)
# Three independent parts, at the same time:
#   1. reads     every migration, 10,000 accounts: each main reading under a second, the totals count everybody, rows read (measure.sql)
#   2. parity    the package v2-23 and 300 accounts: the same answers before and after, account by account (parity.sql)
#   3. way back  tools/db/rollback/v2-23.sql gives back, object by object, a database that never had the package
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PORT="${PGPORT_TEST:-54329}"; DIR="${TITAN_PG_DIR:-/tmp/titan-pg}"; ACCOUNTS="${1:-10000}"
FIRST=20270105170100; LAST=20270105170700            # the migrations of the package v2-23
ROLLBACK="$ROOT/tools/db/rollback/v2-23.sql"
[[ "$ACCOUNTS" =~ ^[0-9]+$ && "$ACCOUNTS" -ge 10000 ]] || { echo "accounts: a number, 10000 at least (on a small table, PostgreSQL reads everything and is right to)"; exit 2; }
if ! "$PGBIN/pg_isready" -h "$DIR" -p "$PORT" >/dev/null 2>&1; then
  [[ -e "$DIR/data" ]] || { mkdir -p "$DIR"; id postgres >/dev/null 2>&1 || useradd -m postgres; chown postgres:postgres "$DIR"
    su postgres -c "$PGBIN/initdb -D $DIR/data -A trust -U postgres >/dev/null"; }
  su postgres -c "$PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log.txt start >/dev/null"; sleep 2
fi
WORK="$(mktemp -d)"; NAMES=(titan_test_$$_reads titan_test_$$_parity titan_test_$$_back titan_test_$$_before titan_test_$$_roles)
PSQL=("$PGBIN/psql" -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -X)
cleanup() { for d in "${NAMES[@]}"; do "${PSQL[@]}" -d postgres -c "drop database if exists $d" >/dev/null 2>&1 || true; done; rm -rf "$WORK"; }
trap cleanup EXIT

# build NAME LAST_VERSION [without]: the structure of production, then the migrations up to a version, with or without the package.
# One processor for each request: the small server of production has no other to lend, and a container has little shared memory.
build() {
  "${PSQL[@]}" -d postgres -c "create database $1" -c "alter database $1 set timezone to 'UTC'" \
    -c "alter database $1 set max_parallel_workers_per_gather = 0" -c "alter database $1 set max_parallel_maintenance_workers = 0"
  local f v; { for f in "$ROOT/tools/db/supabase-shim.sql" "$ROOT"/tools/db/baseline/*.sql; do echo "\\i $f"; done
  for f in "$ROOT"/supabase/migrations/*.sql; do
    v="$(basename "$f" | cut -d_ -f1)"
    [[ "$v" < 20261005150000 || "$v" > "$2" ]] && continue
    [[ "${3:-}" == without && ! "$v" < "$FIRST" ]] && continue
    echo "\\i $f"; echo "insert into supabase_migrations.schema_migrations(version) values ('$v') on conflict do nothing;"
  done; } > "$WORK/$1.sql"
  "${PSQL[@]}" -d "$1" -f "$WORK/$1.sql" >/dev/null 2>"$WORK/$1.err" || { tail -5 "$WORK/$1.err"; return 1; }
}
seed() { "${PSQL[@]}" -d "$1" -1 -v accounts="$2" -v sessions="$3" -v heavy="$4" -f "$HERE/seed.sql" >/dev/null; }
schema() { "$PGBIN/pg_dump" -h "$DIR" -p "$PORT" -U postgres -s "$1" | grep -vE '^\\(un)?restrict '; }

reads() { build "${NAMES[0]}" 99999999999999; seed "${NAMES[0]}" "$ACCOUNTS" 24 3000; "${PSQL[@]}" -d "${NAMES[0]}" -At -v limit_ms="${TITAN_LIMIT_MS:-1000}" -f "$HERE/measure.sql"; }
# The comparison holds in one transaction, one now(): the file loses its own begin and commit there.
parity() { sed -E '/^(begin|commit);$/d' "$ROLLBACK" > "$WORK/rollback.sql"; build "${NAMES[1]}" "$LAST"; seed "${NAMES[1]}" 300 20 60; "${PSQL[@]}" -d "${NAMES[1]}" -At -v rollback="$WORK/rollback.sql" -f "$HERE/parity.sql"; }
back() {
  build "${NAMES[2]}" "$LAST"; build "${NAMES[3]}" "$LAST" without
  "${PSQL[@]}" -d "${NAMES[2]}" -f "$ROLLBACK"
  schema "${NAMES[2]}" > "$WORK/back.sql"
  # The two keys of 20270105170100 stay deferrable on purpose.
  schema "${NAMES[3]}" | sed -E '/titan_cordee_relays_(opened|confirmed)_log_fkey FOREIGN KEY/s/ON DELETE SET NULL;/ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED;/' > "$WORK/before.sql"
  diff "$WORK/before.sql" "$WORK/back.sql" && echo "way back: the database is the one of before the package ($(grep -c '^CREATE FUNCTION' "$WORK/back.sql") functions compared)"
}
# The roles belong to the whole server, not to one database: created once here, or the three parts race for them on a new server.
"${PSQL[@]}" -d postgres -c "create database ${NAMES[4]}"
"${PSQL[@]}" -d "${NAMES[4]}" -f "$ROOT/tools/db/supabase-shim.sql" >/dev/null
status=0; pids=(); parts=(reads parity back)
# « set -e » is ignored inside a function called in a test: each part runs in its own shell.
for part in "${parts[@]}"; do ( set -euo pipefail; SECONDS=0; "$part"; echo "$part: ${SECONDS} s" ) > "$WORK/$part.log" 2>&1 & pids+=($!); done
for i in 0 1 2; do
  code=0; wait "${pids[$i]}" || code=$?
  echo "== ${parts[$i]}"; cat "$WORK/${parts[$i]}.log"
  [[ $code == 0 ]] || { echo "FAILED: ${parts[$i]}"; status=1; }
done
[[ $status == 0 ]] && echo "OK: TITAN holds with $ACCOUNTS accounts."
exit $status
