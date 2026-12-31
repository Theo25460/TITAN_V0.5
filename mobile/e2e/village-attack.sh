#!/usr/bin/env bash
# The memory after an attack, not only after an opening: a village entirely built, thirty-eight monsters, every building damaged (demo/Village.tsx,
# aventure/attaque), three times. It is read before, during and after the attack with the village still open, then once the village is left.
set -euo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app
open_place() { adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null; }
memory() { adb shell dumpsys meminfo "$APP" | tr -d '\r' | awk '!n && /TOTAL( PSS:)? +[0-9]+/ { match($0, /TOTAL( PSS:)? +[0-9]+/); n = substr($0, RSTART, RLENGTH); gsub(/[^0-9]/, "", n) } END { if (!n) exit 1; print n }'; }
. "$(dirname "$0")/memory.sh"
# Touches the last place on the screen that says this: the button of the sheet comes after the one it covers.
touch_text() {
  local x y
  read -r x y < <(grep -oE "\"$1[^\"]*\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]" "$OUT/screen.xml" | tail -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]$' | tr -c '0-9' ' ' | awk '{ print int(($1 + $3) / 2), int(($2 + $4) / 2) }') || true
  [ -n "${y:-}" ] || { photo echec; echo "::error::attack: « $1 » is not on the screen"; exit 1; }
  adb shell input tap "$x" "$y"
}
adb shell am force-stop "$APP"
open_place aventure/rien; wait_for 'text="rien"'; sleep 8; read -r before before_held before_files < <(weigh); held "attack, before"
# The sheet that follows an attack: its free answer is always there. Its sentence changes with the coins (« Personne n’est blessé », or what is missing).
AFTER="Laisser faire les habitants"
first_held=0; late=0
for n in 1 2 3; do
  open_place aventure/attaque; stands 90; wait_for "Défendre le village" 60; web_open="$(web_memory)"
  touch_text "Défendre le village"; wait_for "monstres arrivent" 90; photo "fiche-$n"
  touch_text "Défendre le village"; wait_for 'text="debout[^"]*regarder' 60
  sleep 20; photo "attaque-$n"; web_during="$(web_memory)"
  # It is watched to its end when this machine is fast enough. If not, « Passer » shows the same result at once.
  for _ in $(seq 1 25); do screen_text > "$OUT/screen.xml" || true; ! grep -q "$AFTER" "$OUT/screen.xml" || break; sleep 3; done
  if ! grep -q "$AFTER" "$OUT/screen.xml" && grep -q "Passer" "$OUT/screen.xml"; then touch_text "Passer"; echo "attack $n: shortened"; fi
  wait_for "$AFTER" 60; sleep 5; photo "bilan-$n"
  echo "memory, attack $n, village open (PSS, KB): application $(memory); its web process when opened $web_open, during $web_during, after $(web_memory)" | tee -a "$OUT/memory.txt"
  open_place aventure/rien; sleep 8; read -r closed closed_held closed_files < <(weigh); held "attack $n, closed"; refuse_native "attack $n" "$in_use" || late=1
  echo "memory, attack $n, village left (PSS, KB): before $before, now $closed, cleaned $cleaned; web processes $(adb shell ps -A -o NAME | tr -d '\r' | grep -c sandboxed_process || true)" | tee -a "$OUT/memory.txt"
  echo "memory held, then pages of files (KB), attack $n: before $before_held + $before_files, now $closed_held + $closed_files" | tee -a "$OUT/memory.txt"
  if [ "$n" = 1 ]; then first_held="$closed_held"; refuse "attack 1" "$before_held" "$closed_held" "$closed_files" || late=1; fi
done
# The same limits as the visits of village-android.sh (memory.sh).
refuse "attack 3" "$before_held" "$closed_held" "$closed_files" "$first_held" || late=1
adb shell am force-stop "$APP"
[ "$late" = 0 ] || exit 1
echo "village: three attacks of thirty-eight monsters, and the memory comes back"
