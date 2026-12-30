#!/usr/bin/env bash
# Runs inside the Android emulator job: install the test build, play the Maestro journey, collect proof.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/e2e-out"
mkdir -p "$OUT"
APK="$ROOT/mobile/android/app/build/outputs/apk/release/app-release.apk"
adb wait-for-device
# The CI emulator is slow right after boot: Android may show "Pixel Launcher isn't responding" over the app and hide it from the test.
adb shell settings put global hide_error_dialogs 1 || true
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
# E4.1 (REPO-C3-09): since C2 the app follows the phone's language, and the CI emulator is in English while the journeys read the
# French texts. The emulator (google_apis image, root allowed) is switched to French, then the framework restarts on that locale.
if adb root >/dev/null 2>&1; then
  adb wait-for-device
  adb shell setprop persist.sys.locale fr-FR
  # A session saved « now » starts its duration earlier: just after midnight it belongs to the day before, and an adventure started today
  # rightly leaves it out. Around midnight the phone therefore lives where it is still the evening.
  zone=""
  case "$(date -u +%H)" in 23|00|01) zone=America/New_York;; esac
  # Restarting the framework leaves sys.boot_completed at the « 1 » of the first start: read too early, it let the install begin while the
  # package manager was not there yet. The value is cleared first, so that a « 1 » can only come from the new start.
  adb shell setprop sys.boot_completed 0
  adb shell setprop ctl.restart zygote
  sleep 5
  adb wait-for-device
  ready=0
  for _ in $(seq 1 150); do
    if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && adb shell pm path android >/dev/null 2>&1; then ready=1; break; fi
    sleep 2
  done
  [ "$ready" = 1 ] || { echo "::error::Android has not restarted in French after five minutes"; exit 1; }
  adb shell settings put global hide_error_dialogs 1 || true
  # Set once Android is up: a setting written just before the restart is lost, and the emulated network then gives the phone the machine's
  # own time zone. It is read again after a moment, so that the journeys never start on the wrong day.
  if [ -n "$zone" ]; then
    for _ in $(seq 1 10); do
      adb shell settings put global auto_time_zone 0 || true
      adb shell cmd alarm set-timezone "$zone" || true
      sleep 3
      now="$(adb shell getprop persist.sys.timezone | tr -d '\r')"
      [ "$now" = "$zone" ] && break
    done
    [ "$now" = "$zone" ] || { echo "::error::the phone's time zone is « $now », not « $zone »"; exit 1; }
  fi
fi
adb shell getprop persist.sys.locale
echo "phone clock: $(adb shell date | tr -d '\r')"
adb install -r "$APK"
# Belt and braces on Android 13+: the app's own language is French too (no effect where the system locale already is).
adb shell cmd locale set-app-locales fr.titanapp.app --locales fr-FR >/dev/null 2>&1 || true
{
  adb shell getprop ro.product.model
  adb shell getprop ro.build.version.sdk
  adb shell wm size
  adb shell wm density
  printf 'Test APK bytes: %s\n' "$(wc -c < "$APK")"
} > "$OUT/device.txt" 2>&1
adb logcat -c
adb logcat -v time > "$OUT/logcat.txt" 2>&1 &
LOGCAT=$!
adb shell am force-stop fr.titanapp.app
adb shell am start -W -n fr.titanapp.app/.MainActivity > "$OUT/startup-cold.txt" 2>&1 || true
sleep 3
adb shell input keyevent KEYCODE_HOME || true
adb shell am start -W -n fr.titanapp.app/.MainActivity > "$OUT/startup-resume.txt" 2>&1 || true
adb shell am force-stop fr.titanapp.app
cd "$OUT"
status=0
# What Android itself wrote about a stop of the application, native or not. The live journal is not enough: its lines read « AndroidRuntime( 1234): ».
crash_trace() { timeout 30 adb logcat -b crash -d -v brief 2>/dev/null | grep -vE "^-+ beginning" | tail -n 120 || true; }
# One short test instead of the whole journey, each on a phone of its own and within its time (e2e_village_only).
if [ -n "${TITAN_E2E_ONLY:-}" ]; then
  # What this machine has left, every five seconds: an emulator that disappears says nothing by itself.
  while sleep 5; do echo "$(date -u +%T) free $(free -m | awk '/^Mem/ { print $7 }') MB, emulator $(ps -eo rss,comm | awk '/qemu-system/ { s += $1 } END { print int(s / 1024) }') MB"; done > "$OUT/machine.txt" 2>&1 &
  WATCH=$!
  case "$TITAN_E2E_ONLY" in
    controle*) timeout 1500 "$ROOT/mobile/e2e/village-android.sh" "$OUT/village" || status=$? ;;
    # The proof that the memory test still sees a leak: a former one is put back, and the test must refuse it, for its memory and nothing else.
    fuite*)
      if timeout 1500 "$ROOT/mobile/e2e/village-android.sh" "$OUT/village" texte; then echo "::error::the memory test no longer sees a leak"; status=1
      elif [ -f "$OUT/village/memory-refused" ]; then echo "memory test: the former leak is seen, as it must be"
      else echo "::error::the journey stopped before it could judge the memory"; status=1; fi ;;
    ab-*) timeout 2400 "$ROOT/mobile/e2e/village-ab.sh" "$OUT/ab" "${TITAN_E2E_ONLY#ab-}" || status=$? ;;
    attaque*) timeout 2100 "$ROOT/mobile/e2e/village-attack.sh" "$OUT/attaque" || status=$? ;;
    arbre) timeout 900 "$ROOT/mobile/e2e/village-tree.sh" "$OUT/arbre" || status=$? ;;
    effets) timeout 2100 "$ROOT/mobile/e2e/village-tree-effects.sh" "$OUT/effets" || status=$? ;;
    # The game as it is, opened twenty times: how often does this phone fall?
    jeu-*) EFFECTS="$(printf 'jeutemoin %.0s' {1..20})" timeout 3000 "$ROOT/mobile/e2e/village-tree-effects.sh" "$OUT/effets" || status=$? ;;
    visites-*) timeout 1500 "$ROOT/mobile/e2e/village-memory.sh" "$OUT/village-memory" "${TITAN_E2E_ONLY#visites-}" || status=$? ;;
    comparaison) timeout 1500 "$ROOT/mobile/e2e/village-memory.sh" "$OUT/village-memory" || status=$? ;;
    navigation) timeout 1200 "$ROOT/mobile/e2e/navigation-memory.sh" "$OUT/navigation" || status=$? ;;
    *) echo "::error::unknown part: $TITAN_E2E_ONLY"; status=1 ;;
  esac
  kill "$WATCH" 2>/dev/null || true
  timeout 10 adb get-state > /dev/null 2>&1 || { echo "::error::the emulator itself is gone"; sudo dmesg 2>/dev/null | grep -iE "out of memory|oom|qemu|segfault|general protection" | tail -n 8 || true; status=1; }
  echo "::group::La machine et les traces d'arrêt"; sort -t' ' -k3n "$OUT/machine.txt" | head -n 1; tail -n 12 "$OUT/machine.txt"; crash_trace; grep -E "fr\.titanapp|chromium|WebView|lowmemory|gralloc|EGL|OpenGL" "$OUT/logcat.txt" | tail -n 100 || true; echo "::endgroup::"
  kill "$LOGCAT" 2>/dev/null || true
  exit "$status"
fi
echo "screens.live for A: ${E2E_LIVE_FOR_A:?missing replica capability check}" > "$OUT/live-capability.txt"
"$HOME/.maestro/bin/maestro" test -e LIVE_FOR_A="$E2E_LIVE_FOR_A" "$ROOT/mobile/e2e/flows" --format junit --output "$OUT/maestro-report.xml" --test-output-dir "$OUT/maestro" || status=$?
# Exercise the same installed APK at 320 and 800 dp, including search with the keyboard open.
if [ "$status" -eq 0 ]; then
  for viewport in 640x1136 1600x2560; do
    adb shell wm size "$viewport"
    adb shell wm density 320
    "$HOME/.maestro/bin/maestro" test "$ROOT/mobile/e2e/layout/catalogue.yaml" \
      --test-output-dir "$OUT/layout-$viewport" || { status=$?; break; }
  done
  adb shell wm size reset
  adb shell wm density reset
fi
adb shell dumpsys meminfo fr.titanapp.app > "$OUT/meminfo.txt" 2>&1 || true
adb shell dumpsys gfxinfo fr.titanapp.app framestats > "$OUT/framestats.txt" 2>&1 || true
# Keep the previous aggregate samples above at the historical checkpoint (after restoring
# the viewport). Measure navigation separately in the same process, with a primed cache.
journeys="$ROOT/mobile/e2e/journeys"
maestro="$HOME/.maestro/bin/maestro"
if [ "$status" -eq 0 ]; then
  "$maestro" test "$journeys/prepare-tabs.yaml" --test-output-dir "$OUT/perf/prepare" || status=$?
fi
if [ "$status" -eq 0 ]; then
  for pass in warmup 1 2 3; do
    adb shell dumpsys gfxinfo fr.titanapp.app reset > /dev/null
    "$maestro" test "$journeys/tabs.yaml" --test-output-dir "$OUT/perf/$pass" || { status=$?; break; }
    adb shell dumpsys gfxinfo fr.titanapp.app framestats > "$OUT/perf/tabs-$pass.txt"
    adb shell dumpsys meminfo fr.titanapp.app > "$OUT/perf/memory-$pass.txt"
  done
fi
if [ "$status" -eq 0 ]; then
  "$maestro" test "$journeys/social.yaml" --test-output-dir "$OUT/social" || status=$?
fi
# HUMAN DESIGN III: the shared components in the six colours of the spaces, and the back gesture that closes a sheet first.
if [ "$status" -eq 0 ]; then
  "$ROOT/mobile/e2e/demonstration-android.sh" "$OUT/demonstration" || status=$?
fi
# The village: the only web view of the application, what it refuses, and the memory it gives back.
if [ "$status" -eq 0 ]; then
  "$ROOT/mobile/e2e/village-android.sh" "$OUT/village" || status=$?
fi
if [ "$status" -eq 0 ]; then
  "$ROOT/mobile/e2e/village-attack.sh" "$OUT/attaque" || status=$?
fi
# On failure, print what the device was showing and the app's errors, so the cause is readable in the job log itself.
if [ "$status" -ne 0 ]; then
  echo "::group::Diagnostic : écran de l'appareil et erreurs de l'application"
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true
  echo "--- éléments visibles (texte, identifiant, description) ---"
  adb shell cat /sdcard/ui.xml 2>/dev/null | sed 's/></>\n</g' | grep -oE '(text|resource-id|content-desc)="[^"]+"' | sort -u | head -80 || true
  echo "--- journal de l'application ---"
  grep -E "ReactNativeJS|AndroidRuntime|ReactNative|fr\.titanapp" "$OUT/logcat.txt" | grep -vE "chatty|ActivityManager|uiautomator|RuntimeInit|Using default boot image|lock profiling|Shutting down VM" | tail -70 || true
  echo "--- traces d'arrêt ---"
  crash_trace
  echo "::endgroup::"
fi
kill "$LOGCAT" 2>/dev/null || true
# A crash or an uncaught JavaScript error fails the run even if every screen was reached.
# Only a crash of OUR process counts: a generic "FATAL EXCEPTION" also matches the test driver's own threads (Maestro), which is not the app.
if grep -E "AndroidRuntime ?(\( *[0-9]+\))?: Process: fr.titanapp.app|ReactNativeJS.*(TypeError|ReferenceError|Unhandled)" "$OUT/logcat.txt" > "$OUT/crashes.txt"; then
  echo "::error::crash or JavaScript error in logcat (see crashes.txt)"; cat "$OUT/crashes.txt" | head -40; status=1
fi
exit $status
