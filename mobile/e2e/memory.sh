# Read by the tests of the village and of the memory, which set APP and OUT.
# What the memory is made of, as it stands, then once the phone has been asked to clean up (both engines): what stays is really held, the rest was only waiting.
# « native in use » is what the application still holds; « freed but kept » is what Android has not taken back yet.
detail() {
  adb shell dumpsys meminfo "$APP" | tr -d '\r' > "$OUT/meminfo.txt" || true
  { echo "== $1"; cat "$OUT/meminfo.txt"; } >> "$OUT/memory-full.txt"
  echo "$1: $(awk '/App Summary/ { la = 1 } la && /(Java Heap|Native Heap|Code|Stack|Graphics|Private Other|System):/ { sub(/^ +/, ""); split($0, m, ":"); split(m[2], v, " "); printf "%s %s, ", m[1], v[1] } /TOTAL PSS:/ { printf "total %s", $3; la = 0 } /^ +Native Heap +[0-9]/ { used = $(NF - 1); free = $NF } /^ +(Views|WebViews|AppContexts):| WebViews:/ { for (i = 1; i < NF; i++) if ($i ~ /^(Views|WebViews|AppContexts):$/) printf ", %s %s", $i, $(i + 1) } END { printf ", native in use %s, freed but kept %s", used, free }' "$OUT/meminfo.txt")" | tee -a "$OUT/memory-detail.txt"
}
# Whose pages « Code » counts, and whether the phone could take them back: a clean page is read again from its file when it is needed.
# What the phone has left says whether it was looking for memory: when it is, it takes these pages back and swaps the rest.
pages_of() { echo "$1, files: $(awk '/^ +(\.so|\.apk|\.dex|\.oat|\.art|\.jar|Other) mmap/ { name = $1; for (i = 1; i <= NF; i++) if ($i == "mmap") { printf "%s %s (clean %s, dirty %s), ", name, $(i + 1), $(i + 3), $(i + 2); break } }' "$OUT/meminfo.txt")phone: $(adb shell cat /proc/meminfo | tr -d '\r' | awk '/^(MemAvailable|SwapFree|SwapTotal):/ { printf "%s %d MB, ", $1, $2 / 1024 }')" | tee -a "$OUT/memory-detail.txt"; }
clean() { local pid; pid="$(adb shell pidof "$APP" | tr -d '\r')"; adb shell am send-trim-memory "$APP" RUNNING_CRITICAL > /dev/null 2>&1 || true; adb shell "su 0 kill -10 $pid" || true; sleep 3; adb shell "su 0 kill -10 $pid" || true; sleep 3; }
held() { detail "$1"; in_use="$(awk '/^ +Native Heap +[0-9]/ { print $(NF - 1); exit }' "$OUT/meminfo.txt")"; pages_of "$1"; clean; cleaned="$(memory)"; detail "$1, cleaned"; }
# The memory of the application in two parts. What the phone can take back at once, without losing anything: the pages read from files (the browser built into
# Android, the code of the application) that nobody has changed. And all the rest, which is really held: what was written, wherever it lives, swap included.
# The kernel counts a page of a file that was changed with the rest (Pss_Anon), so « held » is everything but Pss_File. Prints: total, held, files.
weigh() {
  local total files
  total="$(memory)"; files="$(adb shell "su 0 cat /proc/$(adb shell pidof "$APP" | tr -d '\r')/smaps_rollup" | tr -d '\r' | awk '/^Pss_File:/ { print $2 }')"
  [ -n "$total" ] && [ -n "$files" ] || { echo "::error::memory: the phone did not say what its pages are" >&2; return 1; }
  echo "$total $((total - files)) $files"
}
# The limits, in KB (30/12/2026: 95 to 122 MB held at the end, 161 to 182 with the leak that is put back on purpose). A visit must give back what it took (80 MB, then 40 MB, as before) out of what is really held; and what is held at the end has a ceiling of
# its own, because the start changes from one phone to another. The pages of files have a wide ceiling: it is there to see them drift, not to save them.
GIVEN_BACK=80000; STILL_GROWS=40000; HELD_MAX=150000; FILES_MAX=160000
# What the application still uses of its native memory, once a place is left, without what is freed and waits for Android to take it back: the clearest sign of a
# leak (30/12/2026: 72 MB at the very most over seven normal runs, 93 at the very least with the leak put back, over five).
NATIVE_MAX=82000
refuse_native() { [ "${2:?no native memory read}" -le "$NATIVE_MAX" ] || { echo "::error::$1: the application still uses too much native memory ($2 KB, $NATIVE_MAX at most)"; return 1; }; }
# refuse <name> <held before> <held after> <files after> [held the time before]: says every limit that is passed, and returns 1 if there is one.
refuse() {
  local bad=0
  if [ "$3" -gt $(($2 + GIVEN_BACK)) ]; then echo "::error::$1: the memory did not come back ($2 then $3 KB held)"; bad=1; fi
  if [ "$3" -gt "$HELD_MAX" ]; then echo "::error::$1: too much memory is held ($3 KB, $HELD_MAX at most)"; bad=1; fi
  if [ "$4" -gt "$FILES_MAX" ]; then echo "::error::$1: the pages of files keep adding up ($4 KB, $FILES_MAX at most)"; bad=1; fi
  if [ -n "${5:-}" ] && [ "$3" -gt $(($5 + STILL_GROWS)) ]; then echo "::error::$1: the memory keeps growing ($5 then $3 KB held)"; bad=1; fi
  return "$bad"
}
photo() { adb exec-out screencap -p > "$OUT/$1.png"; }
screen_text() { for _ in 1 2 3; do adb shell uiautomator dump /sdcard/village.xml > /dev/null 2>&1 && adb shell cat /sdcard/village.xml && return; sleep 1; done; }
# Waits for a text, up to 40 seconds (or twice the number given: this machine draws the village without a graphics card); the last hierarchy stays in the evidence.
wait_for() { for _ in $(seq 1 "${2:-20}"); do timeout 10 adb get-state > /dev/null 2>&1 || { echo "::error::village: the emulator disappeared before « $1 »"; exit 1; }; [ -n "$(adb shell pidof "$APP")" ] || { echo "::error::village: the application stopped before « $1 »"; exit 1; }; screen_text > "$OUT/screen.xml" || true; grep -q "$1" "$OUT/screen.xml" && return 0; sleep 2; done; photo echec; echo "::error::village: « $1 » never appeared; the screen says: $(grep -oE 'text="[^"]+"' "$OUT/screen.xml" | head -12 | tr '\n' ' ')"; exit 1; }
# How long the village takes to stand, on a machine without a graphics card: the application itself gives up after sixty seconds (DEBOUT, Jeu.tsx).
stands() { local since=$SECONDS; wait_for 'text="debout' "${1:-60}"; echo "village: stands after $((SECONDS - since)) s at most, $(grep -oE 'debout [0-9]+s' "$OUT/screen.xml" | grep -oE '[0-9]+' | head -1) s after the last of its data (the application gives up at 60)"; }
# The page lives in a process of its own, which « memory » does not count: this one does. Read from the system: asking that process itself
# (« dumpsys meminfo ») is refused by its sandbox, and stops it.
web_memory() { local pid sum=0 n; for pid in $(adb shell ps -A -o PID,NAME | tr -d '\r' | awk '/webview.*sandboxed_process/ { print $1 }'); do n="$(adb shell "su 0 cat /proc/$pid/smaps_rollup" | tr -d '\r' | awk '/^Pss:/ { print $2 }')"; sum=$((sum + ${n:-0})); done; echo "$sum"; }
