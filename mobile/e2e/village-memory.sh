#!/usr/bin/env bash
# Where the memory of the village goes: the same ten visits, each time in a new process, of another tab, of an empty web view, of the game left at once,
# of the game left once drawn, and of the game kept instead of loaded again. It only measures: village-android.sh is the one that refuses.
set -euo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app
open_place() { adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null; }
memory() { adb shell dumpsys meminfo "$APP" | tr -d '\r' | awk '/TOTAL PSS:/ { print $3 }'; }
. "$(dirname "$0")/memory.sh"
drawn() { for _ in $(seq 1 40); do adb shell uiautomator dump /sdcard/village.xml > /dev/null 2>&1 && adb shell cat /sdcard/village.xml > "$OUT/screen.xml" && grep -q 'text="debout' "$OUT/screen.xml" && return 0; sleep 2; done; echo "village: not drawn in time"; }
# ten <name> <place visited> <place between> [drawn]
ten() {
  adb shell am force-stop "$APP"
  open_place aventure/contenu/0; sleep 8; held "$1, before"
  if [ "$2" = aventure/garde ]; then open_place "$2"; drawn; fi
  for _ in $(seq 1 10); do open_place "$2"; if [ "${4:-}" = drawn ]; then drawn; else sleep 1; fi; open_place "$3"; sleep 1; done
  sleep 8; held "$1, after ten"
}
ten "another tab" aventure/commandes/0 aventure/contenu/0
ten "empty web view" aventure/vide aventure/contenu/0
ten "game, left at once" aventure/village aventure/contenu/0
ten "game, left once drawn" aventure/village aventure/contenu/0 drawn
ten "game, kept" aventure/garde aventure/cache
adb shell am force-stop "$APP"
