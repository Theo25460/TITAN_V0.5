#!/usr/bin/env bash
# The real application, signed in, without the demonstration screen: does it give back what a screen opened then closed takes, and what the tabs take?
# It only measures.
set -euo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app; HERE="$(cd "$(dirname "$0")" && pwd)"; MAESTRO="$HOME/.maestro/bin/maestro"
memory() { adb shell dumpsys meminfo "$APP" | tr -d '\r' | awk '/TOTAL PSS:/ { print $3 }'; }
. "$HERE/memory.sh"
"$MAESTRO" test "$HERE/flows/01-first-session.yaml" --test-output-dir "$OUT/connexion"
"$MAESTRO" test "$HERE/journeys/prepare-tabs.yaml" --test-output-dir "$OUT/prepare"
for what in ecran onglets; do
  "$MAESTRO" test -e FOIS=1 "$HERE/journeys/memoire-$what.yaml" --test-output-dir "$OUT/$what-0"
  sleep 8; held "application, $what, first time"
  for round in 1 2 3; do
    "$MAESTRO" test -e FOIS=10 "$HERE/journeys/memoire-$what.yaml" --test-output-dir "$OUT/$what-$round"
    sleep 8; held "application, $what, after ${round}0"
  done
done
echo "village: the application without the village is measured"
