#!/usr/bin/env bash
# Replay TITAN's pending migrations on a throwaway local Postgres built from the production
# structure snapshot (tools/db/baseline, no data), then run the SQL tests in sql/tests.
# Usage: tools/db/test-migrations.sh [first-migration-version]   (default: 20261005150000)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PORT="${PGPORT_TEST:-54329}"
DIR="${TITAN_PG_DIR:-/tmp/titan-pg}"
FROM="${1:-20261005150000}"
DB="titan_test_$$"

# fsync=off: this base is thrown away, nobody reads it after a crash. With it on, a commit waits for the disk and nothing can interrupt that wait:
# a disk stopped for some ten seconds gives exactly the failure seen on GitHub on 28/12/2026 in test-support-concurrency.py, whose rule is sound.
if ! "$PGBIN/pg_isready" -h "$DIR" -p "$PORT" >/dev/null 2>&1; then
  rm -rf "$DIR"; mkdir -p "$DIR"
  id postgres >/dev/null 2>&1 || useradd -m postgres
  chown postgres:postgres "$DIR"
  su postgres -c "$PGBIN/initdb -D $DIR/data -A trust -U postgres >/dev/null && $PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR -c fsync=off' -l $DIR/log.txt start >/dev/null"
  sleep 2
fi
PSQL=("$PGBIN/psql" -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -d postgres -c "create database $DB" >/dev/null
# E3 (E3-09): production (Supabase) runs in UTC and several canonical date tests assume it; a developer machine may not
# (E4.1 found the same failure independently: TZ=Europe/Paris broke 300_adventure_quests.sql « UTC daily grouping »).
"${PSQL[@]}" -d postgres -c "alter database $DB set timezone to 'UTC'" >/dev/null
trap 'code=$?; [[ $code == 0 ]] || { echo "Postgres log, last lines:"; tail -n 20 "$DIR/log.txt" 2>/dev/null; }; "${PSQL[@]}" -d postgres -c "drop database if exists $DB" >/dev/null 2>&1 || true' EXIT

TITAN_PG_VERSION_NUM="$("${PSQL[@]}" -d "$DB" -At -c "show server_version_num")"
echo "Disposable PostgreSQL server_version_num=$TITAN_PG_VERSION_NUM"
if [[ -n "${TITAN_EXPECT_PG_VERSION_NUM:-}" && "$TITAN_PG_VERSION_NUM" != "$TITAN_EXPECT_PG_VERSION_NUM" ]]; then
  echo "Unexpected PostgreSQL version: expected $TITAN_EXPECT_PG_VERSION_NUM, got $TITAN_PG_VERSION_NUM"; exit 1
fi

run() { echo "  · $(basename "$1")"; "${PSQL[@]}" -d "$DB" -f "$1"; }
echo "Baseline (production structure, no data)"
run "$ROOT/tools/db/supabase-shim.sql"
for f in "$ROOT"/tools/db/baseline/*.sql; do run "$f"; done
if [[ -n "${RELEASE_SQL:-}" ]]; then
  echo "One-shot release file $RELEASE_SQL"
  run "$ROOT/$RELEASE_SQL"
  echo "  · second run must refuse and change nothing"
  if "${PSQL[@]}" -d "$DB" -f "$ROOT/$RELEASE_SQL" >/dev/null 2>&1; then echo "release file ran twice"; exit 1; fi
  echo "Follow-up migrations not included in the historical release file"
  for f in "$ROOT"/supabase/migrations/*.sql; do
    v="$(basename "$f" | cut -d_ -f1)"
    [[ "$v" < "$FROM" ]] && continue
    [[ "$v" =~ ^[0-9]{14}$ ]] || { echo "invalid migration version"; exit 1; }
    included=$("${PSQL[@]}" -d "$DB" -At -c "select exists(select 1 from supabase_migrations.schema_migrations where version='$v')")
    [[ "$included" == "t" ]] || run "$f"
  done
else
  echo "Pending migrations from $FROM"
  for f in "$ROOT"/supabase/migrations/*.sql; do
    v="$(basename "$f" | cut -d_ -f1)"
    [[ "$v" < "$FROM" ]] && continue
    run "$f"
  done
fi
echo "SQL tests"
for f in "$ROOT"/sql/tests/300_*.sql; do run "$f"; done
echo "Economy migration preserves caller transaction"
run "$ROOT/tools/db/test-economy-migration.sql"
echo "Release preflight and postflight gates (rollback-only disposable fixtures)"
if guard=$(python3 "$ROOT/tools/db/test-release-gates.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "release gate runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: release gate tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · release gate non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-release-gates.py" "${PSQL[@]}" -d "$DB"
echo "V1.1 postflight gate (rollback-only)"
if guard=$(python3 "$ROOT/tools/db/test-v11-gates.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "V1.1 gate runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the V1.1 gate tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
python3 "$ROOT/tools/db/test-v11-gates.py" "${PSQL[@]}" -d "$DB"
echo "Economy concurrency contracts (two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-economy-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: economy concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-economy-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Entitlement ownership concurrency contract (two real service-role connections)"
if guard=$(python3 "$ROOT/tools/db/test-entitlement-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "entitlement runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: entitlement concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · entitlement non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-entitlement-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Analysis views concurrency contracts (two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-analysis-views-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "analysis views runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: analysis views concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · analysis views non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-analysis-views-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Support concurrency contracts (two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-support-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "support runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: support concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · support non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-support-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Adventure concurrency contracts (two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-adventure-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "adventure runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: adventure concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · adventure non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-adventure-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Branch decision concurrency contract (V1.5.0, two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-branch-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "branch runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: branch concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · branch non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-branch-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Guardian resolution concurrency contract (V1.5.1, two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-guardian-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "guardian runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: guardian concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · guardian non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-guardian-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Campaign mechanic concurrency contract (V1.5.3, two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-campaign-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "campaign runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: campaign concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · campaign non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-campaign-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Consequence discovery concurrency contract (V1.5.2, two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-consequence-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "consequence runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: consequence concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · consequence non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-consequence-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Quest chain concurrency contract (V1.5.4, two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-quest-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: quest concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
python3 "$ROOT/tools/db/test-quest-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Chronicle concurrency contract (V1.5.5, two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-chronicle-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: chronicle concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
python3 "$ROOT/tools/db/test-chronicle-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Training rate concurrency contracts (two real connections)"
if guard=$(python3 "$ROOT/tools/db/test-training-rate-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "training rate runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: training rate concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
python3 "$ROOT/tools/db/test-training-rate-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Appeals concurrency contracts (two real connections, with cap sensitivity probe)"
if guard=$(python3 "$ROOT/tools/db/test-appeals-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "appeals runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: appeals concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
echo "  · appeals non-test database refused before fixtures"
python3 "$ROOT/tools/db/test-appeals-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Reward hold and appeal concurrency contracts (real overlapping connections)"
if guard=$(python3 "$ROOT/tools/db/test-reward-appeal-concurrency.py" "${PSQL[@]}" -d postgres 2>&1); then
  echo "reward/appeal runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: reward and appeal concurrency tests require a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
python3 "$ROOT/tools/db/test-reward-appeal-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "Source consent and cross-source import concurrency contracts (real overlapping connections)"
python3 "$ROOT/tools/db/test-import-concurrency.py" "${PSQL[@]}" -d "$DB"
echo "V1.6.4 history migration proofs (5 000 rows, reimports, withdrawals, isolated export reimport)"
if guard=$(node "$ROOT/tools/db/test-history-migration.mjs" "${PSQL[@]}" -d postgres 2>&1); then
  echo "history migration runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the history migration proof requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
node "$ROOT/tools/db/test-history-migration.mjs" "${PSQL[@]}" -d "$DB"
echo "Coach series: sent once, whatever the double tap, the cut connection or the second tab (real overlapping connections, N9)"
if guard=$(bash "$ROOT/tools/db/test-coach-series-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "coach series concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the coach series concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-coach-series-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Coach follow-up link concurrency contract (two real connections, V1.9.1)"
if guard=$(bash "$ROOT/tools/db/test-coach-followup-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "coach follow-up concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the coach follow-up concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-coach-followup-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Coach review send concurrency contract (two real connections, V1.9.3)"
if guard=$(bash "$ROOT/tools/db/test-coach-review-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "coach review concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the coach review concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-coach-review-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Coach programme send and revision concurrency contract (two real connections, V1.9.4)"
if guard=$(bash "$ROOT/tools/db/test-coach-program-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "coach programme concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the coach programme concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-coach-program-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Coach cycle report validation and next-cycle concurrency contract (two real connections, V1.9.5)"
if guard=$(bash "$ROOT/tools/db/test-coach-cycle-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "coach cycle report concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the coach cycle report concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-coach-cycle-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Coach group block send concurrency contract (two real connections, V1.9.6)"
if guard=$(bash "$ROOT/tools/db/test-coach-group-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "coach group concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the coach group concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-coach-group-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Cordée relay concurrency contract (two real connections, V1.8.1)"
if guard=$(bash "$ROOT/tools/db/test-cordee-relay-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "relay concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the relay concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-cordee-relay-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Cordée handover concurrency contract (two real connections, V1.8.2)"
if guard=$(bash "$ROOT/tools/db/test-cordee-reprise-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "handover concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the handover concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-cordee-reprise-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Cordée proposal concurrency contract (two real connections, V1.8.3)"
if guard=$(bash "$ROOT/tools/db/test-cordee-suite-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "proposal concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the proposal concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-cordee-suite-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Club season concurrency contract (two real connections, V1.8.4)"
if guard=$(bash "$ROOT/tools/db/test-club-season-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "club season concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the club season concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-club-season-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Club match concurrency contract (two real connections, V1.8.5)"
if guard=$(bash "$ROOT/tools/db/test-club-match-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "club match concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the club match concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-club-match-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "Club agenda concurrency contract (two real connections, V1.8.6)"
if guard=$(bash "$ROOT/tools/db/test-club-agenda-concurrency.sh" "${PSQL[@]}" -d postgres 2>&1); then
  echo "club agenda concurrency runner accepted a non-test database"; exit 1
fi
[[ "$guard" == "Refused: the club agenda concurrency test requires a titan_test_ disposable database" ]] || { echo "$guard"; exit 1; }
bash "$ROOT/tools/db/test-club-agenda-concurrency.sh" "${PSQL[@]}" -d "$DB"
echo "OK: migrations and tests passed on a clean replica."
