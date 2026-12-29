#!/usr/bin/env bash
# The isolated web view of the village on a real Android, in the test APK (demo/Village.tsx): it draws, it answers a touch, a page that tries to
# get out stays inside, and the memory comes back when it is left. No account, no network: everything on this screen is invented.
set -euo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app
open_place() { adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null; }
photo() { adb exec-out screencap -p > "$OUT/$1.png"; }
screen_text() { for _ in 1 2 3; do adb shell uiautomator dump /sdcard/village.xml > /dev/null 2>&1 && adb shell cat /sdcard/village.xml && return; sleep 1; done; }
# Waits for a text, up to 40 seconds (or twice the number given: this machine draws the village without a graphics card); the last hierarchy stays in the evidence.
wait_for() { for _ in $(seq 1 "${2:-20}"); do [ -n "$(adb shell pidof "$APP")" ] || { echo "::error::village: the application stopped before « $1 »"; exit 1; }; screen_text > "$OUT/screen.xml" || true; grep -q "$1" "$OUT/screen.xml" && return 0; sleep 2; done; photo echec; echo "::error::village: « $1 » never appeared"; exit 1; }
pages() { adb shell ps -A -o NAME | tr -d '\r' | grep -c "sandboxed_process" || true; }
# awk reads to the end: a command that stops at its first line closes the pipe on adb, and « pipefail » then stops the whole journey (141).
memory() { adb shell dumpsys meminfo "$APP" | tr -d '\r' | awk '!n && /TOTAL( PSS:)? +[0-9]+/ { match($0, /TOTAL( PSS:)? +[0-9]+/); n = substr($0, RSTART, RLENGTH); gsub(/[^0-9]/, "", n) } END { if (!n) exit 1; print n }'; }

# The page lives in a process of its own, which « memory » does not count: this one does.
web_memory() { local pid sum=0 n; for pid in $(adb shell ps -A -o PID,NAME | tr -d '\r' | awk '/webview.*sandboxed_process/ { print $1 }'); do n="$(adb shell dumpsys meminfo "$pid" | tr -d '\r' | awk '!n && /TOTAL( PSS:)? +[0-9]+/ { match($0, /TOTAL( PSS:)? +[0-9]+/); n = substr($0, RSTART, RLENGTH); gsub(/[^0-9]/, "", n) } END { print n + 0 }')"; sum=$((sum + n)); done; echo "$sum"; }

# What the memory is made of, as it stands, then once the phone has been asked to clean up (both engines): what stays is really held, the rest was only waiting.
detail() { echo "$1: $(adb shell dumpsys meminfo "$APP" | tr -d '\r' | awk '/App Summary/ { la = 1 } la && /(Java Heap|Native Heap|Code|Stack|Graphics|Private Other|System):/ { sub(/^ +/, ""); split($0, m, ":"); split(m[2], v, " "); printf "%s %s, ", m[1], v[1] } /TOTAL PSS:/ { print "total " $3; exit }')" | tee -a "$OUT/memory-detail.txt"; }
clean() { local pid; pid="$(adb shell pidof "$APP" | tr -d '\r')"; adb shell am send-trim-memory "$APP" RUNNING_CRITICAL > /dev/null 2>&1 || true; adb shell "su 0 kill -10 $pid" || true; sleep 5; }
held() { detail "$1"; clean; cleaned="$(memory)"; detail "$1, cleaned"; }

adb shell am force-stop "$APP"
open_place aventure/contenu/0; sleep 8; before="$(memory)"; pages_before="$(pages)"; held "before"; before_clean="$cleaned"
open_place aventure/village; wait_for 'text="debout' 60; wait_for "Poser l’étape"; photo village; during="$(memory)"; pages_during="$(pages)"; web_during="$(web_memory)"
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
open_place aventure/contenu/0; sleep 1; open_place aventure/village; wait_for 'text="debout' 60; wait_for "Poser l’étape"
echo "village: its web process killed ($(echo $dead)), the application stayed ($app) and the village opened again"
# Left ten times: a view that stayed alive would add its memory each time.
for _ in $(seq 1 10); do open_place aventure/contenu/0; sleep 1; open_place aventure/village; sleep 1; done
open_place aventure/contenu/0; sleep 8; after="$(memory)"; pages_after="$(pages)"; held "after ten visits"; after_clean="$cleaned"
echo "memory (PSS, KB): before $before, village $during, after ten visits $after; web processes: $pages_before, $pages_during, $pages_after" | tee "$OUT/memory.txt"
# Said now, refused at the end: a journey that stops here would not say whether it keeps growing.
late=0
if [ "$after" -gt $((before + 80000)) ]; then echo "::error::village: the memory did not come back ($before then $after KB)"; late=1; fi

# Does it keep growing? Twenty visits, then thirty, always measured once the village is closed; the memory tree is opened in turn with the game.
visits() { local i; for i in $(seq 1 10); do open_place aventure/contenu/0; sleep 1; if [ $((i % 2)) = 0 ]; then open_place aventure/souvenirs; else open_place aventure/village; fi; sleep 1; done; open_place aventure/contenu/0; sleep 8; }
open_place aventure/souvenirs; wait_for "arbre-ouvre"; photo souvenirs; tree="$(memory)"; web_tree="$(web_memory)"
adb shell input keyevent 4; wait_for "arbre-sort"
visits; twenty="$(memory)"; held "after twenty visits"; twenty_clean="$cleaned"; visits; thirty="$(memory)"; pages_thirty="$(pages)"; held "after thirty visits"
echo "memory, closed and cleaned (PSS, KB): before $before_clean, after ten visits $after_clean, twenty $twenty_clean, thirty $cleaned" | tee -a "$OUT/memory.txt"
echo "memory, closed (PSS, KB): before $before, after ten visits $after, twenty $twenty, thirty $thirty ($pages_thirty web processes); open: village $during and its web process $web_during, tree $tree and its web process $web_tree" | tee -a "$OUT/memory.txt"
if [ "$thirty" -gt $((after + 40000)) ]; then echo "::error::village: the memory keeps growing ($after, $twenty, $thirty KB)"; late=1; fi
[ "$late" = 0 ] || exit 1

open_place aventure/evasion; wait_for "toujours-la"; photo evasion
for x in reseau image stockage temoin position fenetre; do grep -q "$x-ferme" "$OUT/screen.xml" || { echo "::error::village: « $x » is not refused"; exit 1; }; done
if grep -qE "[a-z]+-ouvert|panne" "$OUT/screen.xml"; then echo "::error::village: the page got something it must not have"; exit 1; fi
# No link took the person elsewhere: neither the browser, nor the dialler, nor another screen of the application.
adb shell dumpsys activity activities | tr -d '\r' | awk '!n && /topResumedActivity|mResumedActivity/ { n = 1; print }' > "$OUT/front.txt"
grep -q "$APP" "$OUT/front.txt" || { echo "::error::village: a link left the application"; exit 1; }
adb shell am force-stop "$APP"
echo "village: draws, answers, stays inside, gives its memory back"
