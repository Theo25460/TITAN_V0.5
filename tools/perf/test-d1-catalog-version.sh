#!/usr/bin/env bash
# D1 — replays the production structure (tools/db/baseline, no data) and the migrations on a throwaway local Postgres, applies the
# sports catalogue version migration (in production since 9 December 2026) twice, and checks: every kind of change to public.sports moves the version, a
# read does not, anon can call the RPC but cannot read the private table. Never touches a remote database.
# Usage: tools/perf/test-d1-catalog-version.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PORT="${PGPORT_TEST:-54329}"; DIR="${TITAN_PG_DIR:-/tmp/titan-pg}"; DB="titan_test_d1v_$$"
MIG="$ROOT/supabase/migrations/20261208150000_d1_sports_catalog_version.sql"
if ! "$PGBIN/pg_isready" -h "$DIR" -p "$PORT" >/dev/null 2>&1; then
  rm -rf "$DIR"; mkdir -p "$DIR"; id postgres >/dev/null 2>&1 || useradd -m postgres; chown postgres:postgres "$DIR"
  su postgres -c "$PGBIN/initdb -D $DIR/data -A trust -U postgres >/dev/null && $PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log.txt start >/dev/null"; sleep 2
fi
PSQL=("$PGBIN/psql" -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -d postgres -c "create database $DB" >/dev/null
trap '"${PSQL[@]}" -d postgres -c "drop database if exists $DB" >/dev/null 2>&1 || true' EXIT
"${PSQL[@]}" -d "$DB" -f "$ROOT/tools/db/supabase-shim.sql" >/dev/null
for f in "$ROOT"/tools/db/baseline/*.sql; do "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null; done
for f in "$ROOT"/supabase/migrations/*.sql; do v="$(basename "$f" | cut -d_ -f1)"; [[ "$v" < "20261005150000" || "$f" == "$MIG" ]] && continue; "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "migration $f failed"; exit 1; }; done
q() { "${PSQL[@]}" -d "$DB" -At -c "$1"; }
fail() { echo "FAIL: $1"; exit 1; }
"${PSQL[@]}" -d "$DB" -1 -f "$MIG" >/dev/null
"${PSQL[@]}" -d "$DB" -1 -f "$MIG" >/dev/null
V="select public.titan_catalog_version_v1()->>'sports'"
v0="$(q "$V")"; [[ -n "$v0" ]] || fail "no version after install"
q "select count(*) from public.sports" >/dev/null
[[ "$(q "$V")" == "$v0" ]] || fail "a read moved the version"
q "insert into public.sports (id, label, unit, category, is_active) values ('d1_probe', 'Probe', 'min', 'cardio', true)" >/dev/null
v1="$(q "$V")"; [[ "$v1" != "$v0" ]] || fail "insert did not move the version"
q "update public.sports set label = 'Probe 2' where id = 'd1_probe'" >/dev/null
v2="$(q "$V")"; [[ "$v2" != "$v1" ]] || fail "update did not move the version"
q "update public.sports set extra_fields = extra_fields where id = 'd1_probe'" >/dev/null
v3="$(q "$V")"; [[ "$v3" != "$v2" ]] || fail "update without updated_at did not move the version"
q "delete from public.sports where id = 'd1_probe'" >/dev/null
v4="$(q "$V")"; [[ "$v4" != "$v3" ]] || fail "delete did not move the version"
vt="$("${PSQL[@]}" -d "$DB" -At -c "begin; truncate public.sports cascade; select public.titan_catalog_version_v1()->>'sports'; rollback" | tail -1)"
[[ -n "$vt" && "$vt" != "$v4" ]] || fail "truncate did not move the version"
[[ "$(q "set role anon; $V")" == "$v4" ]] || fail "anon cannot read the version"
if q "set role anon; select count(*) from private.titan_catalog_versions" >/dev/null 2>&1; then fail "anon reads the private table"; fi
if q "set role authenticated; select count(*) from private.titan_catalog_versions" >/dev/null 2>&1; then fail "authenticated reads the private table"; fi
echo "versions: install=$v0 insert=$v1 update=$v2 update-without-updated_at=$v3 delete=$v4"
echo "OK: idempotent install, insert/update/delete/truncate move the version, a read does not, anon reads the version only"
