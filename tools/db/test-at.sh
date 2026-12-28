#!/usr/bin/env bash
# Replay the canonical SQL tests as if it were another time: tools/db/test-proposed.sh on a throwaway local Postgres whose clock starts there.
# For a test that turns red at certain hours only. From 23:00 to midnight UTC (22:00 in summer), Paris is already the day after.
# Usage: tools/db/test-at.sh "2026-12-27 23:30:00"   (UTC). Needs libfaketime: apt-get install libfaketime. Never touches production.
set -euo pipefail
[[ "${1:-}" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}\ [0-9]{2}:[0-9]{2}:[0-9]{2}$ ]] || { echo 'Usage: tools/db/test-at.sh "YYYY-MM-DD HH:MM:SS" (UTC)'; exit 1; }
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
LIB="${FAKETIME_LIB:-$(ls /usr/lib/*/faketime/libfaketime.so.1 2>/dev/null | head -1 || true)}"
[[ -r "$LIB" ]] || { echo "libfaketime is missing: apt-get install libfaketime"; exit 1; }
export TITAN_PG_DIR="$(mktemp -d /tmp/titan-pg-at.XXXXXX)" PGPORT_TEST="${PGPORT_TEST:-54339}"
id postgres >/dev/null 2>&1 || useradd -m postgres
chown postgres:postgres "$TITAN_PG_DIR"
trap 'su postgres -c "$PGBIN/pg_ctl -D $TITAN_PG_DIR/data stop -m fast" >/dev/null 2>&1 || true; rm -rf "$TITAN_PG_DIR"' EXIT
su postgres -c "$PGBIN/initdb -D $TITAN_PG_DIR/data -A trust -U postgres >/dev/null"
su postgres -c "LD_PRELOAD=$LIB FAKETIME='@$1' FAKETIME_DONT_FAKE_MONOTONIC=1 TZ=UTC $PGBIN/pg_ctl -w -D $TITAN_PG_DIR/data -o '-p $PGPORT_TEST -k $TITAN_PG_DIR -c fsync=off' -l $TITAN_PG_DIR/log.txt start >/dev/null"
echo "Clock of this Postgres: $("$PGBIN/psql" -h "$TITAN_PG_DIR" -p "$PGPORT_TEST" -U postgres -X -At -c "select (now() at time zone 'UTC')::timestamp(0) || ' UTC, ' || (now() at time zone 'Europe/Paris')::timestamp(0) || ' in Paris'")"
bash "$ROOT/tools/db/test-proposed.sh"
