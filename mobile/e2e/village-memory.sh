#!/usr/bin/env bash
# Where the memory of the village goes: the same visits, ten by ten, each time in a new process, of another tab, of an empty web view, of the game left at once,
# of the game left once drawn, and of a screen opened then closed. It only measures: village-android.sh is the one that refuses.
set -euo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app
open_place() { adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null; }
memory() { adb shell dumpsys meminfo "$APP" | tr -d '\r' | awk '/TOTAL PSS:/ { print $3 }'; }
. "$(dirname "$0")/memory.sh"
drawn() { for _ in $(seq 1 40); do adb shell uiautomator dump /sdcard/village.xml > /dev/null 2>&1 && adb shell cat /sdcard/village.xml > "$OUT/screen.xml" && grep -q 'text="debout' "$OUT/screen.xml" && return 0; sleep 2; done; echo "village: not drawn in time"; }
# visits <name> <place visited> <place between> <rounds of ten> [drawn]
visits() {
  local round
  adb shell am force-stop "$APP"
  open_place "$3"; sleep 8; held "$1, before"
  if [ "$2" = aventure/garde ]; then open_place "$2"; drawn; fi
  for round in $(seq 1 "$4"); do
    for _ in $(seq 1 10); do open_place "$2"; if [ "${5:-}" = drawn ]; then drawn; else sleep 1; fi; open_place "$3"; sleep 1; done
    sleep 8; held "$1, after ${round}0"
  done
}
# The way of the real application: the screen stays, another one opens over it, and « back » closes it.
back_and_forth() {
  local round x y
  adb shell am force-stop "$APP"
  open_place aventure/contenu/0; sleep 8; held "screen opened and closed, before"
  adb shell uiautomator dump /sdcard/village.xml > /dev/null 2>&1; adb shell cat /sdcard/village.xml > "$OUT/screen.xml"
  read -r x y < <(grep -oE '"Course à pied[^"]*"[^>]*bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' "$OUT/screen.xml" | head -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]$' | tr -c '0-9' ' ' | awk '{ print int(($1 + $3) / 2), int(($2 + $4) / 2) }') || true
  [ -n "${y:-}" ] || { echo "village: no row to open on the screen of the components"; return 0; }
  for round in 1 2 3; do
    for _ in $(seq 1 10); do adb shell input tap "$x" "$y"; sleep 1; adb shell input keyevent 4; sleep 1; done
    sleep 8; held "screen opened and closed, after ${round}0"
  done
}
# One question at a time, fifty visits each, in a job of its own: does what grew come back, and is it the text of the page?
case "${2:-}" in
  jeu) visits "game, left at once" aventure/village aventure/rien 5; adb shell am force-stop "$APP"; exit 0 ;;
  arbre) visits "tree, left at once" aventure/souvenirs aventure/rien 5; adb shell am force-stop "$APP"; exit 0 ;;
  page) visits "text of the page, no script" aventure/poids aventure/rien 5; adb shell am force-stop "$APP"; exit 0 ;;
esac
visits "another tab, built again each time" aventure/commandes/0 aventure/contenu/0 1
back_and_forth
visits "empty web view" aventure/vide aventure/rien 1
visits "game, left at once" aventure/village aventure/rien 5
visits "game, left once drawn" aventure/village aventure/rien 2 drawn
adb shell am force-stop "$APP"
