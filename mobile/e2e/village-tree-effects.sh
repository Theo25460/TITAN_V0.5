#!/usr/bin/env bash
# The memory tree with one effect less each time: which one does the graphics driver of this phone not survive? A phone that falls is started again.
# It only looks: a fall here is an answer, not a failure.
set -uo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app; EMULATOR="$ANDROID_HOME/emulator/emulator"
alive() { timeout 10 adb get-state > /dev/null 2>&1; }
open_place() { timeout 30 adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null 2>&1; }
restart() {
  local pid; pid="$(pgrep -f qemu-system | head -1 || true)"
  # Still there but silent: what each of its threads was doing says who fell.
  if [ -n "$pid" ]; then
    command -v gdb > /dev/null || sudo apt-get install -y -qq gdb > /dev/null 2>&1 || true
    sudo timeout 90 gdb -p "$pid" -batch -ex "thread apply all bt 14" > "$OUT/fall-$1.txt" 2>&1 || true
    grep -nE "crash|abort|SIG|gfxstream|swiftshader|angle|GLES|vk_|libGL" "$OUT/fall-$1.txt" | head -n 40 || true
    kill -9 "$pid" 2>/dev/null || true; sleep 3
  fi
  rm -f "$HOME"/.android/avd/test.avd/*.lock
  "$EMULATOR" -port 5554 -avd test -no-window -gpu swiftshader_indirect -noaudio -no-boot-anim -camera-back none > "$OUT/emulator-$1.txt" 2>&1 &
  timeout 240 adb wait-for-device || return 1
  for _ in $(seq 1 100); do [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && return 0; sleep 2; done
  return 1
}
for effect in ${EFFECTS:-liste temoin vide fond bulles opaque moyen petit mipmap}; do
  timeout 20 adb shell am force-stop "$APP" || true
  open_place aventure/rien; sleep 6; open_place "aventure/souvenirs$effect"
  said="no answer"
  for _ in $(seq 1 22); do
    alive || { said="THE PHONE FELL"; break; }
    timeout 30 adb shell uiautomator dump /sdcard/tree.xml > /dev/null 2>&1; timeout 10 adb shell cat /sdcard/tree.xml > "$OUT/tree-$effect.xml" 2>/dev/null
    if grep -q "arbre-ouvre" "$OUT/tree-$effect.xml"; then sleep 6; alive && said="opened" || said="THE PHONE FELL (once opened)"; break; fi
    if grep -qE "panne|arbre-sort" "$OUT/tree-$effect.xml"; then said="its page gave up"; break; fi
    sleep 2
  done
  echo "tree, effect $effect: $said"
  if alive; then timeout 20 adb exec-out screencap -p > "$OUT/tree-$effect.png" || true
  else restart "$effect" || { echo "::error::tree: the phone does not start again after $effect"; exit 1; }; fi
done
echo "village: every effect was tried"
