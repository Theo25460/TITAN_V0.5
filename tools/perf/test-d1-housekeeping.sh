#!/usr/bin/env bash
# D1 — replays the production structure (tools/db/baseline, no data) and every migration on a throwaway local Postgres, then applies
# the proposed housekeeping migration twice in one transaction each, and checks: no duplicate plain index left outside auth, the
# fifteen foreign-key indexes present, a second run changes nothing. Never touches a remote database.
# Usage: tools/perf/test-d1-housekeeping.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PORT="${PGPORT_TEST:-54329}"; DIR="${TITAN_PG_DIR:-/tmp/titan-pg}"; DB="titan_test_d1_$$"
if ! "$PGBIN/pg_isready" -h "$DIR" -p "$PORT" >/dev/null 2>&1; then
  rm -rf "$DIR"; mkdir -p "$DIR"; id postgres >/dev/null 2>&1 || useradd -m postgres; chown postgres:postgres "$DIR"
  su postgres -c "$PGBIN/initdb -D $DIR/data -A trust -U postgres >/dev/null && $PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log.txt start >/dev/null"; sleep 2
fi
PSQL=("$PGBIN/psql" -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -d postgres -c "create database $DB" >/dev/null
trap '"${PSQL[@]}" -d postgres -c "drop database if exists $DB" >/dev/null 2>&1 || true' EXIT
"${PSQL[@]}" -d "$DB" -f "$ROOT/tools/db/supabase-shim.sql" >/dev/null
for f in "$ROOT"/tools/db/baseline/*.sql; do "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null; done
for f in "$ROOT"/supabase/migrations/*.sql; do v="$(basename "$f" | cut -d_ -f1)"; [[ "$v" < "20261005150000" ]] && continue; "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "migration $f failed"; exit 1; }; done
q() { "${PSQL[@]}" -d "$DB" -At -c "$1"; }
DUPS="select count(*) from (select 1 from pg_index where indrelid::regclass::text not like 'auth.%' group by indrelid, indkey, indclass, coalesce(indexprs::text,''), coalesce(indpred::text,'') having count(*) > 1) d"
FKS="select count(*) from pg_indexes where schemaname = 'private' and indexname like 'titan_d1_fk_%'"
echo "before: duplicate index groups=$(q "$DUPS"), D1 foreign-key indexes=$(q "$FKS"), indexes=$(q "select count(*) from pg_indexes")"
"${PSQL[@]}" -d "$DB" -1 -f "$ROOT/supabase/proposed/20261208090000_d1_index_housekeeping.sql" >/dev/null
after1="$(q "select count(*) from pg_indexes")"
echo "after:  duplicate index groups=$(q "$DUPS"), D1 foreign-key indexes=$(q "$FKS"), indexes=$after1"
"${PSQL[@]}" -d "$DB" -1 -f "$ROOT/supabase/proposed/20261208090000_d1_index_housekeeping.sql" >/dev/null
[[ "$(q "$DUPS")" == 0 ]] || { echo "duplicates remain"; exit 1; }
[[ "$(q "$FKS")" == 15 ]] || { echo "foreign-key indexes missing"; exit 1; }
[[ "$(q "select count(*) from pg_indexes")" == "$after1" ]] || { echo "second run changed the indexes"; exit 1; }
echo "OK: idempotent, no duplicate left, 15 foreign-key indexes"
