# Read by village-android.sh and village-memory.sh, which set APP and OUT.
# What the memory is made of, as it stands, then once the phone has been asked to clean up (both engines): what stays is really held, the rest was only waiting.
detail() {
  adb shell dumpsys meminfo "$APP" | tr -d '\r' > "$OUT/meminfo.txt" || true
  { echo "== $1"; cat "$OUT/meminfo.txt"; } >> "$OUT/memory-full.txt"
  echo "$1: $(awk '/App Summary/ { la = 1 } la && /(Java Heap|Native Heap|Code|Stack|Graphics|Private Other|System):/ { sub(/^ +/, ""); split($0, m, ":"); split(m[2], v, " "); printf "%s %s, ", m[1], v[1] } /TOTAL PSS:/ { printf "total %s", $3; la = 0 } /^ +(Views|WebViews|AppContexts):| WebViews:/ { for (i = 1; i < NF; i++) if ($i ~ /^(Views|WebViews|AppContexts):$/) printf ", %s %s", $i, $(i + 1) }' "$OUT/meminfo.txt")" | tee -a "$OUT/memory-detail.txt"
}
clean() { local pid; pid="$(adb shell pidof "$APP" | tr -d '\r')"; adb shell am send-trim-memory "$APP" RUNNING_CRITICAL > /dev/null 2>&1 || true; adb shell "su 0 kill -10 $pid" || true; sleep 3; adb shell "su 0 kill -10 $pid" || true; sleep 3; }
held() { detail "$1"; clean; cleaned="$(memory)"; detail "$1, cleaned"; }
