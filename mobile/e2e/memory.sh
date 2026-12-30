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
held() { detail "$1"; pages_of "$1"; clean; cleaned="$(memory)"; detail "$1, cleaned"; }
photo() { adb exec-out screencap -p > "$OUT/$1.png"; }
screen_text() { for _ in 1 2 3; do adb shell uiautomator dump /sdcard/village.xml > /dev/null 2>&1 && adb shell cat /sdcard/village.xml && return; sleep 1; done; }
# Waits for a text, up to 40 seconds (or twice the number given: this machine draws the village without a graphics card); the last hierarchy stays in the evidence.
wait_for() { for _ in $(seq 1 "${2:-20}"); do timeout 10 adb get-state > /dev/null 2>&1 || { echo "::error::village: the emulator disappeared before « $1 »"; exit 1; }; [ -n "$(adb shell pidof "$APP")" ] || { echo "::error::village: the application stopped before « $1 »"; exit 1; }; screen_text > "$OUT/screen.xml" || true; grep -q "$1" "$OUT/screen.xml" && return 0; sleep 2; done; photo echec; echo "::error::village: « $1 » never appeared"; exit 1; }
# The page lives in a process of its own, which « memory » does not count: this one does. Read from the system: asking that process itself
# (« dumpsys meminfo ») is refused by its sandbox, and stops it.
web_memory() { local pid sum=0 n; for pid in $(adb shell ps -A -o PID,NAME | tr -d '\r' | awk '/webview.*sandboxed_process/ { print $1 }'); do n="$(adb shell "su 0 cat /proc/$pid/smaps_rollup" | tr -d '\r' | awk '/^Pss:/ { print $2 }')"; sum=$((sum + ${n:-0})); done; echo "$sum"; }
