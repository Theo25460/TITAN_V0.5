#!/usr/bin/env bash
# The throwaway Postgres of the SQL tests, started in one place. To be sourced; PGBIN names the folder of the Postgres programs.
#   throwaway_postgres <folder> <port> [keep]
# A server that already answers in that folder is used as it is. Otherwise a new base is made there; with « keep », a base made here before is started again.
# fsync=off: nobody reads this base after a crash. With it on, a commit waits for the disk and nothing can interrupt that wait: a disk stopped for some
# ten seconds gives exactly the failure seen on GitHub on 28/12/2026 in test-support-concurrency.py, whose rule is sound.
# That option would put a real base at risk. So only /tmp/titan-pg… is accepted (never a host name, another folder or a link), and only a base this file
# made and marked is started. Proof: tests/base-jetable.test.mjs.
throwaway_postgres() {
  local dir="$1" port="$2" keep="${3:-}"
  if [[ ! "$dir" =~ ^/tmp/titan-pg[A-Za-z0-9._-]*$ || -L "$dir" || ! "$port" =~ ^[0-9]{4,5}$ ]]; then
    echo "Refused: the SQL tests only use a throwaway Postgres in /tmp/titan-pg… (TITAN_PG_DIR), on a port of four or five digits (PGPORT_TEST)." >&2; return 1
  fi
  if "$PGBIN/pg_isready" -h "$dir" -p "$port" >/dev/null 2>&1; then return 0; fi
  if [[ "$keep" == keep && -e "$dir/data" ]]; then
    [[ -f "$dir/.titan-throwaway" ]] || { echo "Refused: $dir/data was not made by tools/db/throwaway-postgres.sh. Remove $dir, or choose another TITAN_PG_DIR." >&2; return 1; }
  else
    rm -rf "$dir"; mkdir -p "$dir"
    id postgres >/dev/null 2>&1 || useradd -m postgres
    chown postgres:postgres "$dir"
    su postgres -c "$PGBIN/initdb -D $dir/data -A trust -U postgres >/dev/null"
    touch "$dir/.titan-throwaway"
  fi
  su postgres -c "$PGBIN/pg_ctl -D $dir/data -o '-p $port -k $dir -c fsync=off' -l $dir/log.txt start >/dev/null"
  sleep 2
}
