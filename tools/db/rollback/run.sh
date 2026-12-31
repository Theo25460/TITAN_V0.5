#!/usr/bin/env bash
# The way back of every package that production does not have yet (supabase/release-v2-XX whose README says « NON APPLIQUÉ »), on throwaway databases of a
# local Postgres. It never reaches a real server: the only address it knows is the local socket directory of tools/db/test-migrations.sh.
# Usage: bash tools/db/rollback/run.sh                     (three minutes; the parts after « there » run at the same time)
#   1. there and back   the packages are applied one by one, with people who write something in each; then undone one by one, the last first. After each
#                       one: the structure, the functions, the rights and the scheduled tasks are those of before, 00-check-before.sql says ok = true,
#                       no row is lost but the ones the file announces, and people can still correct a session, export their data, erase their account.
#   2. again            the packages are applied again: same state, and what people had written is back.
#   3. alone            each package undone while the later ones stay, but those its file asks to undo first (« Undo first »): refused without them, nothing
#                       else moves with them, and everything applied again gives the same database.
#   4. denied           auth.users belongs to Supabase: v2-12 is undone too if production refuses to take a trigger away from it.
#   5. erase            the same way back with the « --ERASE » lines: nothing of the packages is left, but the key of the private zones.
#   6. identity         once every package is there, an erased account is looked for in every column of every table: nobody is named any more.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PORT="${PGPORT_TEST:-54329}"; DIR="${TITAN_PG_DIR:-/tmp/titan-pg}"
source "$ROOT/tools/db/throwaway-postgres.sh"
throwaway_postgres "$DIR" "$PORT" keep
WORK="$(mktemp -d)"; DB="titan_test_$$_there"; FULL="titan_test_$$_full"; ONE=""
PSQL=("$PGBIN/psql" -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -X)
cleanup() { for d in "$DB" "$FULL" titan_test_$$_{way,alone,denied,erase,identity}{,_copy}; do "${PSQL[@]}" -d postgres -c "drop database if exists $d" >/dev/null 2>&1 || true; done; rm -rf "$WORK"; }
trap cleanup EXIT
fail() { echo "FAILED: $*"; exit 1; }
copy() { "${PSQL[@]}" -d postgres -c "drop database if exists $2" -c "create database $2 template $1" 2>/dev/null; }

mapfile -t PACKAGES < <(for d in "$ROOT"/supabase/release-v2-*/; do head -1 "$d/README.md" | grep -q 'NON APPLIQUÉ' && basename "$d" | sed 's/^release-//'; done | sort -V)
for p in "${PACKAGES[@]}"; do [[ -f "$HERE/$p.sql" ]] || fail "$p is not applied in production and has no tools/db/rollback/$p.sql"; done

# Where production stands: the last migration before the first of these packages.
FIRST="$(ls "$ROOT/supabase/release-${PACKAGES[0]}" | sed -nE 's/^01-([0-9]{14})_.*/\1/p')"

# The structure (rights in alphabetical order: PostgreSQL keeps the order they were given in), then the scheduled tasks.
structure() {
  "$PGBIN/pg_dump" -h "$DIR" -p "$PORT" -U postgres -s -N rollback_test "$1" | grep -vE '^\\(un)?restrict ' \
    | awk '/^(GRANT|REVOKE) /{ if (!s) fflush(); print | "sort"; s = 1; next } { if (s) { close("sort"); s = 0 } print }'
  "${PSQL[@]}" -d "$1" -At -c "select 'task ' || jobname || ' | ' || schedule || ' | ' || command from cron.job order by 1"
}
# One line for each table: how many rows, and a fingerprint of what they hold.
rows() { "${PSQL[@]}" -d "$1" -At -f "$HERE/rows.sql"; }
said() { "${PSQL[@]}" -d "$1" -At -c "select rollback_test.$2('$3')" 2>&1 >/dev/null | grep -E 'ERROR|CONTEXT' | head -3 || true; }
ask() { local m; m="$(said "$@")"; [[ -z "$m" ]] || fail "$m"; }
checked() { # DATABASE FILE: every row of a release check says ok = true
  local n; n="$("${PSQL[@]}" -d "$1" -At -f "$2" | grep -c '|t$' || true)"; [[ "$n" == 2 ]] || { "${PSQL[@]}" -d "$1" -f "$2"; fail "$2 on $1"; }
}
apply() { # DATABASE PACKAGE, as the owner would: the check, the files in order, the check
  local d="$ROOT/supabase/release-$2" f
  checked "$1" "$d/00-check-before.sql"
  for f in "$d"/[0-9][0-9]-2*.sql; do "${PSQL[@]}" -d "$1" -f "$f" >/dev/null 2>"$WORK/err" || { grep -m3 ERROR "$WORK/err"; fail "$f"; }; done
  checked "$1" "$d/99-check-after.sql"
}
# The rows a file says it changes or loses. Everything else must be untouched.
announced() {
  local own='supabase_migrations.schema_migrations'
  case "$1" in
    v2-11) own+='|titan_expeditions' ;; v2-12) own+='|private.titan_health_hourly|private.titan_app_errors|cron.job' ;; v2-18) own+='|private.titan_health_hourly' ;;
    v2-22) own+='|private.titan_lab_summaries' ;; v2-24) own+='|coach_links' ;; v2-26) own+='|sports|private.titan_catalog_versions' ;;
    v2-27) own+='|private.titan_push_devices|private.titan_notices|private.titan_common_results|private.titan_common_challenges|titan_challenges|titan_challenge_members|private.titan_retention_rules|private.atlas_works|private.titan_crew_workers' ;;
    v2-28) own+='|cron.job' ;;
    v2-36) own+='|titan_challenges|titan_challenge_members|private.titan_common_results|private.titan_shared_shapes|private.titan_retention_rules' ;;
    v2-38) own+='|private.titan_retention_rules' ;;
    v2-30) own+='|private.titan_retention_rules' ;;
    v2-39) own+='|private.titan_import_batches' ;;
    v2-42) own+='|private.titan_retention_rules' ;;
    v2-45) own+='|adventure_profiles' ;;
    v2-23) own+='|private.titan_health_hourly|private.titan_shared_totals|private.titan_shared_state|private.titan_risk_state|private.titan_receipt_rule|private.titan_capacity|cron.job' ;;
  esac
  echo "$own"
}

"${PSQL[@]}" -d postgres -c "create database $DB" -c "alter database $DB set timezone to 'UTC'"
registry=""
{ echo "\\i $ROOT/tools/db/supabase-shim.sql"; echo "\\i $HERE/cron.sql"; for f in "$ROOT"/tools/db/baseline/*.sql; do echo "\\i $f"; done
  for f in "$ROOT"/supabase/migrations/*.sql; do
    v="$(basename "$f" | cut -d_ -f1)"; [[ "$v" < "$FIRST" ]] || continue
    registry+="${registry:+,}('$v','$(basename "$f" .sql | cut -d_ -f2-)')"
    [[ "$v" < 20261005150000 ]] || echo "\\i $f"
  done
  echo "insert into supabase_migrations.schema_migrations(version, name) values $registry on conflict do nothing;"; echo "\\i $HERE/fill.sql"
} > "$WORK/start.sql"
"${PSQL[@]}" -d "$DB" -f "$WORK/start.sql" >/dev/null 2>"$WORK/err" || { grep -m3 ERROR "$WORK/err"; fail "the state of production"; }
ask "$DB" fill before

# 1. There…
state=production; structure "$DB" > "$WORK/production.sql"; before=()
for p in "${PACKAGES[@]}"; do
  before+=("$state"); apply "$DB" "$p"; ask "$DB" fill "$p"; structure "$DB" > "$WORK/$p.sql"; state="$p"
done
rows "$DB" > "$WORK/full.rows"; copy "$DB" "$FULL"      # from here on, nobody connects to it: it is only copied
echo "there: ${#PACKAGES[@]} packages applied one by one, ${PACKAGES[0]} to $state"

# …and back.
# What a file leaves behind even with its « --ERASE » lines, and why is written in the file.
stays() {
  case "$1" in
    v2-21) echo 'drop table private.titan_zone_key;' ;;
    v2-23) for k in opened confirmed; do echo "alter table private.titan_cordee_relays alter constraint titan_cordee_relays_${k}_log_fkey not deferrable;"; done ;;
  esac
}
back() { # keep | erase
  local i p was f; : > "$WORK/kept.sql"
  for ((i = ${#PACKAGES[@]} - 1; i >= 0; i--)); do
    p="${PACKAGES[$i]}"; was="${before[$i]}"; f="$HERE/$p.sql"
    [[ "$1" == erase ]] && { sed 's/^--ERASE //' "$f" > "$WORK/erase.sql"; f="$WORK/erase.sql"; }
    rows "$DB" > "$WORK/a.rows"
    "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>"$WORK/err" || { grep -m3 -E 'ERROR|DETAIL' "$WORK/err"; fail "$p is not undone"; }
    rows "$DB" > "$WORK/b.rows"; checked "$DB" "$ROOT/supabase/release-$p/00-check-before.sql"
    if [[ "$1" == keep ]]; then
      diff "$WORK/a.rows" "$WORK/b.rows" | sed -nE 's/^[<>] ([^|]+).*/\1/p' | sort -u | grep -vxE "$(announced "$p")" && fail "$p: rows changed without a word"
      sed -n 's/^--ERASE //p' "$HERE/$p.sql" >> "$WORK/kept.sql"; ask "$DB" undone "$p"
    fi
    stays "$p" >> "$WORK/kept.sql"
    # What stays on purpose is taken away from a copy, for the comparison.
    copy "$DB" "$ONE"; "${PSQL[@]}" -d "$ONE" -f "$WORK/kept.sql" >/dev/null 2>&1 || fail "$p: what it keeps"
    structure "$ONE" > "$WORK/now.sql"
    diff "$STATES/$was.sql" "$WORK/now.sql" > "$WORK/diff" || { head -20 "$WORK/diff"; fail "$p: the structure is not the one of before"; }
  done
}
way() {
  back keep
  echo "back: each package undone, the last first; the database of before each time, and what people wrote is kept"
  local p t
  for p in "${PACKAGES[@]}"; do apply "$DB" "$p"; done
  structure "$DB" | diff "$STATES/${PACKAGES[-1]}.sql" - > "$WORK/diff" || { head -20 "$WORK/diff"; fail "applied again, the database is not the same"; }
  rows "$DB" > "$WORK/again.rows"
  for t in titan_shield_erasures titan_session_templates titan_custom_exercises atlas_state atlas_events atlas_elan titan_private_zones titan_followed_stretches titan_zone_key titan_lab_layouts titan_routes \
    titan_crew_workers titan_crew_invites titan_outings titan_outing_guests titan_session_proposals titan_moment_replies titan_sport_profiles titan_notice_prefs titan_content_reports atlas_works atlas_marks \
    titan_coach_series titan_coach_series_items titan_coach_replies titan_coach_board_seen titan_week_cheers titan_imported_activities titan_cairns titan_cairn_members titan_cairn_stones titan_cairn_shares titan_carnet_accounts titan_moment_traces; do
    [[ "$(grep "^private.$t|" "$STATES/full.rows")" == "$(grep "^private.$t|" "$WORK/again.rows")" ]] || fail "applied again, $t is not what people had written"
  done
  echo "again: applied a second time, same database, and what people had written is back"
}
alone() {
  local p q f first taken=() after=()
  for p in "${PACKAGES[@]}"; do
    copy "$FULL" "$ONE"; first="$(sed -nE 's/^-- Undo first: (v2-[^.]*)\..*/\1/p' "$HERE/$p.sql" | tr -d ',')"
    if [[ -n "$first" ]]; then
      # The file is right to ask for them: without them it is refused, and nothing changes.
      "${PSQL[@]}" -d "$ONE" -f "$HERE/$p.sql" >/dev/null 2>"$WORK/err" && fail "$p does not need $first to be undone first"
      grep -qE 'LATER_(VERSION|USE)' "$WORK/err" || { grep -m2 ERROR "$WORK/err"; fail "$p alone: refused for another reason"; }
      rows "$ONE" | diff "$STATES/full.rows" - >/dev/null || fail "$p alone: refused, but something changed"
      after+=("$p after $first")
    else taken+=("$p"); fi
    for q in $first "$p"; do "${PSQL[@]}" -d "$ONE" -f "$HERE/$q.sql" >/dev/null 2>"$WORK/err" || { grep -m2 ERROR "$WORK/err"; fail "$p: $q is refused, « Undo first » is not right"; }; done
    ask "$ONE" undone "$p"
    for q in $(tr ' ' '\n' <<< "$p $first" | sort -V); do for f in "$ROOT/supabase/release-$q"/[0-9][0-9]-2*.sql; do
      "${PSQL[@]}" -d "$ONE" -f "$f" >/dev/null 2>"$WORK/err" || { grep -m2 ERROR "$WORK/err"; fail "$p undone, $q is not applied again"; }
    done; done
    checked "$ONE" "$ROOT/supabase/release-${PACKAGES[-1]}/99-check-after.sql"
    structure "$ONE" | diff "$STATES/${PACKAGES[-1]}.sql" - > "$WORK/diff" || { head -20 "$WORK/diff"; fail "$p alone: the database is not the same at the end"; }
  done
  echo "alone, while the later packages stay: ${taken[*]}"; printf '  %s\n' "${after[@]}"
}
# The same error as PostgreSQL gives to a role that does not own the table. Dropping a table whose key points to auth.users is not refused: the inner
# triggers of a key do not count.
denied() {
  local q f p=v2-12; [[ -f "$HERE/$p.sql" ]] || return 0
  copy "$FULL" "$ONE"
  "${PSQL[@]}" -d "$ONE" -c "create function rollback_test.denied() returns event_trigger language plpgsql as \$\$ begin
    if exists (select 1 from pg_event_trigger_dropped_objects() where object_type = 'trigger' and object_identity like '% on auth.users' and object_identity not like '%RI_ConstraintTrigger%') then
      raise insufficient_privilege using message = 'must be owner of relation users'; end if; end \$\$" \
    -c "create event trigger rollback_test_denied on sql_drop execute function rollback_test.denied()"
  for q in $(sed -nE 's/^-- Undo first: (v2-[^.]*)\..*/\1/p' "$HERE/$p.sql" | tr -d ',') "$p"; do
    "${PSQL[@]}" -d "$ONE" -f "$HERE/$q.sql" >/dev/null 2>"$WORK/err" || { grep -m2 ERROR "$WORK/err"; fail "$q is not undone when auth.users refuses"; }
  done
  # Nothing of the package acts any more: five accounts go in one statement, and none is written down.
  "${PSQL[@]}" -d "$ONE" >/dev/null 2>"$WORK/err" <<'SQL' || { grep -m2 ERROR "$WORK/err"; fail "$p undone, its guards still act on auth.users"; }
insert into auth.users(id, raw_user_meta_data) select ('00000000-0000-4000-8000-0000000dead' || g)::uuid, '{}' from generate_series(1, 5) g;
do $$ declare n bigint := (select count(*) from private.titan_shield_erasures); begin
  delete from auth.users where id::text like '%dead_';
  assert (select count(*) from private.titan_shield_erasures) = n, 'an erasure is still written down';
end $$;
SQL
  "${PSQL[@]}" -d "$ONE" -c "drop event trigger rollback_test_denied"
  for q in "$p" $(sed -nE 's/^-- Undo first: (v2-[^.]*)\..*/\1/p' "$HERE/$p.sql" | tr -d ',' | tr ' ' '\n' | sort -V); do for f in "$ROOT/supabase/release-$q"/[0-9][0-9]-2*.sql; do
    "${PSQL[@]}" -d "$ONE" -f "$f" >/dev/null 2>"$WORK/err" || { grep -m2 ERROR "$WORK/err"; fail "$q is not applied again after the refusal"; }
  done; done
  structure "$ONE" | diff "$STATES/${PACKAGES[-1]}.sql" - > "$WORK/diff" || { head -20 "$WORK/diff"; fail "$p after a refusal: the database is not the same at the end"; }
  echo "denied: $p is undone, then applied again, even if nobody but Supabase may take a trigger away from auth.users"
}
identity() {
  asked() { "${PSQL[@]}" -d "$DB" "$@" >/dev/null 2>"$WORK/err" || { grep -m1 ERROR "$WORK/err"; fail "an erased account must name nobody (tools/db/rollback/identity.sql)"; }; }
  # Three transactions: the functions, the person everywhere, the search.
  asked -f "$HERE/identity.sql"; asked -c "select rollback_test.everywhere()"; asked -c "select rollback_test.nobody()"
  echo "identity: erased by the person, then by the administration, an account written in every column that holds a person is found nowhere"
}
erase() { back erase; echo "erase: nothing is left of the packages, but the key of the private zones"; }

# « set -e » is ignored inside a function called in a test: each part runs in its own shell, with its own databases and its own folder.
STATES="$WORK"; status=0; pids=(); parts=(way alone denied erase identity)
for part in "${parts[@]}"; do
  ( set -euo pipefail; trap - EXIT; WORK="$STATES/$part"; mkdir "$WORK"; DB="titan_test_$$_$part"; ONE="${DB}_copy"; [[ "$part" == alone || "$part" == denied ]] || copy "$FULL" "$DB"; "$part" ) > "$STATES/$part.log" 2>&1 & pids+=($!)
done
for i in "${!parts[@]}"; do wait "${pids[$i]}" || status=1; cat "$STATES/${parts[$i]}.log"; done
[[ $status == 0 ]] && echo "OK: ${#PACKAGES[@]} packages can be undone."
exit $status
