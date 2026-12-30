#!/usr/bin/env bash
# The isolated web view of the village on a real Android, in the test APK (demo/Village.tsx): it draws, it answers a touch, a page that tries to
# get out stays inside, and the memory comes back when it is left. No account, no network: everything on this screen is invented.
set -euo pipefail
# Second argument: the way the game is opened. « texte » puts a former leak back, and this test must then refuse it (« fuite » in run-emulator.sh).
OUT="${1:?output folder}"; mkdir -p "$OUT"; GAME="aventure/${2:-village}"
APP=fr.titanapp.app
open_place() { adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null; }
pages() { adb shell ps -A -o NAME | tr -d '\r' | grep -c "sandboxed_process" || true; }
# awk reads to the end: a command that stops at its first line closes the pipe on adb, and « pipefail » then stops the whole journey (141).
memory() { adb shell dumpsys meminfo "$APP" | tr -d '\r' | awk '!n && /TOTAL( PSS:)? +[0-9]+/ { match($0, /TOTAL( PSS:)? +[0-9]+/); n = substr($0, RSTART, RLENGTH); gsub(/[^0-9]/, "", n) } END { if (!n) exit 1; print n }'; }
. "$(dirname "$0")/memory.sh"

# « rien » is this same screen without the view: another tab would bring its own memory into the count (village-memory.sh measures it).
adb shell am force-stop "$APP"
open_place aventure/rien; wait_for 'text="rien"'; sleep 8; read -r before before_held before_files < <(weigh); pages_before="$(pages)"; held "before"; before_clean="$cleaned"
open_place "$GAME"; stands 60; wait_for "Poser l’étape"; photo village; during="$(memory)"; pages_during="$(pages)"; web_during="$(web_memory)"
# A touch in the game reaches the application through the filter.
read -r x y < <(grep -oE '"Poser l’étape[^"]*"[^>]*bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' "$OUT/screen.xml" | head -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]$' | tr -c '0-9' ' ' | awk '{ print int(($1 + $3) / 2), int(($2 + $4) / 2) }') || true
[ -n "${y:-}" ] || { echo "::error::village: its button is not on the screen"; exit 1; }
adb shell input tap "$x" "$y"
# The screen adds each message to the same line: « debout ouvrir ».
wait_for 'text="debout[^"]*ouvrir'
# The phone takes the page's process away, as it does when it is short of memory: the application stays, says so, and the village opens again.
dead="$(adb shell ps -A -o PID,NAME | tr -d '\r' | awk '/webview.*sandboxed_process/ { print $1 }')"; app="$(adb shell pidof "$APP" | tr -d '\r')"
[ -n "$dead" ] || { echo "::error::village: no web process to stop"; exit 1; }
adb shell "su 0 kill -9 $(echo $dead)"
wait_for 'text="[^"]*panne'; photo arretee
[ "$(adb shell pidof "$APP" | tr -d '\r')" = "$app" ] || { echo "::error::village: the application did not survive its web view"; exit 1; }
open_place aventure/rien; sleep 1; open_place "$GAME"; stands 60; wait_for "Poser l’étape"
echo "village: its web process killed ($(echo $dead)), the application stayed ($app) and the village opened again"
# Left ten times: a view that stayed alive would add its memory each time.
for _ in $(seq 1 10); do open_place aventure/rien; sleep 1; open_place "$GAME"; sleep 1; done
open_place aventure/rien; sleep 8; read -r after after_held after_files < <(weigh); pages_after="$(pages)"; held "after ten visits"; after_clean="$cleaned"
echo "memory (PSS, KB): before $before, village $during, after ten visits $after; web processes: $pages_before, $pages_during, $pages_after" | tee "$OUT/memory.txt"
# Said now, refused at the end: a journey that stops here would not say whether it keeps growing.
late=0
echo "memory held, then pages of files (KB): before $before_held + $before_files, after ten visits $after_held + $after_files" | tee -a "$OUT/memory.txt"
refuse "village, ten visits" "$before_held" "$after_held" "$after_files" || late=1
refuse_native "village, ten visits" "$in_use" || late=1

# Does it keep growing? Twenty visits, then thirty, always measured once the village is closed; the memory tree is opened in turn with the game.
visits() { local i; for i in $(seq 1 10); do open_place aventure/rien; sleep 1; if [ $((i % 2)) = 0 ]; then open_place aventure/souvenirs; else open_place "$GAME"; fi; sleep 1; done; open_place aventure/rien; sleep 8; }
open_place aventure/souvenirs; wait_for "arbre-ouvre"; photo souvenirs; tree="$(memory)"; web_tree="$(web_memory)"
adb shell input keyevent 4; wait_for "arbre-sort"
visits; read -r twenty twenty_held twenty_files < <(weigh); held "after twenty visits"; twenty_clean="$cleaned"; refuse_native "village, twenty visits" "$in_use" || late=1; visits; read -r thirty thirty_held thirty_files < <(weigh); pages_thirty="$(pages)"; held "after thirty visits"
echo "memory, closed and cleaned (PSS, KB): before $before_clean, after ten visits $after_clean, twenty $twenty_clean, thirty $cleaned" | tee -a "$OUT/memory.txt"
echo "memory, closed (PSS, KB): before $before, after ten visits $after, twenty $twenty, thirty $thirty ($pages_thirty web processes); open: village $during and its web process $web_during, tree $tree and its web process $web_tree" | tee -a "$OUT/memory.txt"
echo "memory held, then pages of files (KB): after twenty visits $twenty_held + $twenty_files, thirty $thirty_held + $thirty_files" | tee -a "$OUT/memory.txt"
refuse "village, thirty visits" "$before_held" "$thirty_held" "$thirty_files" "$after_held" || late=1
refuse_native "village, thirty visits" "$in_use" || late=1
[ "$late" = 0 ] || touch "$OUT/memory-refused"
[ "$GAME" = aventure/village ] || { adb shell am force-stop "$APP"; exit "$late"; }

# The page given as text, then the real one, where Android reads it in the application: the same attempts, the same refusals. Played even when the memory is refused.
for place in evasion evasionfichier; do
  open_place aventure/rien; sleep 1; open_place "aventure/$place"; wait_for "toujours-la" 40; photo "$place"
  for x in reseau image stockage temoin position fichier cadre fenetre; do grep -q "$x-ferme" "$OUT/screen.xml" || { echo "::error::village, $place: « $x » is not refused"; exit 1; }; done
  if grep -qE "[a-z]+-ouvert|panne" "$OUT/screen.xml"; then echo "::error::village, $place: the page got something it must not have"; exit 1; fi
  echo "village, $place: nothing got out"
done
# No link took the person elsewhere: neither the browser, nor the dialler, nor another screen of the application.
adb shell dumpsys activity activities | tr -d '\r' | awk '!n && /topResumedActivity|mResumedActivity/ { n = 1; print }' > "$OUT/front.txt"
grep -q "$APP" "$OUT/front.txt" || { echo "::error::village: a link left the application"; exit 1; }
adb shell am force-stop "$APP"
[ "$late" = 0 ] || exit 1
echo "village: draws, answers, stays inside, gives its memory back"
