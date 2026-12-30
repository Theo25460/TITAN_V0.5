#!/usr/bin/env bash
# The memory tree alone, opened three times: does the phone hold, and what does each opening cost? The village is not opened before it.
set -euo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app
open_place() { adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null; }
memory() { adb shell dumpsys meminfo "$APP" | tr -d '\r' | awk '/TOTAL PSS:/ { print $3 }'; }
. "$(dirname "$0")/memory.sh"
adb shell am force-stop "$APP"
open_place aventure/rien; sleep 8; held "tree, before"
for n in 1 2 3; do
  open_place aventure/souvenirs; wait_for "arbre-ouvre"; photo "arbre-$n"
  echo "tree, opening $n: application $(memory) KB, its web process $(web_memory) KB; phone: $(adb shell cat /proc/meminfo | tr -d '\r' | awk '/MemAvailable/ { print int($2 / 1024) }') MB left"
  adb shell input keyevent 4; wait_for "arbre-sort"
  open_place aventure/rien; sleep 8; held "tree, closed $n"
done
echo "village: the tree opened and closed three times"
