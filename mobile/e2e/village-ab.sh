#!/usr/bin/env bash
# MESURE : la version d'avant l'allègement et celle d'après, ouvertes en alternance sur le même appareil, l'application arrêtée entre deux.
set -euo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"; APP=fr.titanapp.app
echo "ab machine: $(lscpu | awk -F: '/Model name/ { sub(/^ +/, "", $2); print $2 }'), $(nproc) cores, $(awk '/MHz/ { s += $4; n++ } END { print int(s / n) }' /proc/cpuinfo) MHz"
open_place() { adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null; }
A=avant; B=apres; [ $(($2 % 2)) = 1 ] || { A=apres; B=avant; }
for vue in $A $B $B $A $A $B $B $A; do
  adb shell am force-stop "$APP"; sleep 3; open_place aventure/rien; sleep 10; open_place "aventure/mesure$vue"
  for _ in $(seq 1 25); do sleep 8; adb shell uiautomator dump /sdcard/v.xml > /dev/null 2>&1 && adb shell cat /sdcard/v.xml > "$OUT/v.xml" || true; ! grep -qE 'text="[^"]*(fini|panne)' "$OUT/v.xml" || break; done
  echo "ab $vue: $(grep -oE 'text="page=[^"]*"|text="[^"]*panne[^"]*"' "$OUT/v.xml" | head -1)"
done
