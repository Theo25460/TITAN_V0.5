#!/usr/bin/env bash
# The memory tree, or the game (effects that start with « jeu »), with part of its preparation taken away each time: what does the graphics driver of this phone not survive? A phone that falls is started again.
# It only looks: a fall here is an answer, not a failure.
set -uo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app; EMULATOR="$ANDROID_HOME/emulator/emulator"
# The first phone was not started from here: the next ones leave a trace when they fall. One is enough to read, and it is as big as the phone.
ulimit -c unlimited; sudo sysctl -q -w kernel.core_pattern=/tmp/fall.%p || true
command -v gdb > /dev/null || { sudo apt-get update -qq; sudo apt-get install -y -qq gdb; } > /dev/null 2>&1 || true
trace() {
  # The system's own line: which thread fell, and how far inside which file.
  sudo dmesg 2>/dev/null | grep -i "segfault\|general protection\|trap" | tail -n 1 | cut -c1-240 | sed 's/^/tree: the system says /'
  local core; core="$(find /tmp -maxdepth 1 -name 'fall.*' | head -1)"; [ -n "$core" ] || return 0
  if [ ! -s "$OUT/fall.txt" ]; then
    local bin; bin="$(ls "$ANDROID_HOME"/emulator/qemu/linux-x86_64/qemu-system-x86_64-headless)"
    sudo timeout 200 gdb -batch -ex "info registers" -ex "info files" -ex "x/70i \$rip-160" -ex "x/24gx \$rsp" -ex "thread apply all -s bt 3" "$bin" "$core" > "$OUT/fall-more.txt" 2>&1 || true
    echo "::group::Où il tombe, en détail"; grep -E "^r[a-z0-9]+ +0x|is \.text$|is \.rodata$|^ +0x|^=> 0x|^0x7f[0-9a-f]+:|^Thread|^#[0-2] " "$OUT/fall-more.txt" | cut -c1-200 | head -n 260 || true; echo "::endgroup::"
    sudo timeout 150 gdb -batch -ex "bt 30" -ex "info registers rip rdi rax" -ex "x/6i \$rip" "$ANDROID_HOME/emulator/qemu/linux-x86_64/qemu-system-x86_64-headless" "$core" > "$OUT/fall.txt" 2>&1 || true
    echo "tree: where it fell ($1)"; grep -E "^#|SIG|terminated|=>" "$OUT/fall.txt" | cut -c1-260 | head -n 40 || true
  fi
  sudo rm -f /tmp/fall.*
}
alive() { timeout 10 adb get-state > /dev/null 2>&1; }
open_place() { timeout 30 adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null 2>&1; }
restart() {
  local pid; pid="$(pgrep -f qemu-system | head -1 || true)"
  sleep 5; trace "$1"
  if [ -n "$pid" ]; then kill -9 "$pid" 2>/dev/null || true; sleep 3; fi
  rm -f "$HOME"/.android/avd/test.avd/*.lock
  "$EMULATOR" -port 5554 -avd test -no-window -gpu swiftshader_indirect -noaudio -no-boot-anim -camera-back none > "$OUT/emulator-$1.txt" 2>&1 &
  timeout 240 adb wait-for-device || return 1
  for _ in $(seq 1 100); do [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && return 0; sleep 2; done
  return 1
}
for effect in ${EFFECTS:-temoin sans contexte nuanceurs textures toiles profondeur lisse}; do
  timeout 20 adb shell am force-stop "$APP" || true
  open_place aventure/rien; sleep 6; case "$effect" in jeu*) place="$effect" there="debout" tries=60 ;; *) place="souvenirs$effect" there="arbre-ouvre" tries=22 ;; esac
  began=$SECONDS; open_place "aventure/$place"
  said="no answer"
  for _ in $(seq 1 "$tries"); do
    alive || { said="THE PHONE FELL"; break; }
    timeout 30 adb shell uiautomator dump /sdcard/tree.xml > /dev/null 2>&1; timeout 10 adb shell cat /sdcard/tree.xml > "$OUT/tree-$effect.xml" 2>/dev/null
    if grep -q "$there" "$OUT/tree-$effect.xml"; then sleep 6; alive && said="opened" || said="THE PHONE FELL (once opened)"; break; fi
    if grep -qE "panne|arbre-sort" "$OUT/tree-$effect.xml"; then said="its page gave up"; break; fi
    sleep 2
  done
  echo "tree, effect $effect: $said, after $((SECONDS - began)) s"
  if alive; then timeout 20 adb exec-out screencap -p > "$OUT/tree-$effect.png" || true
  else restart "$effect" || { echo "::error::tree: the phone does not start again after $effect"; exit 1; }; fi
done
echo "village: every effect was tried"
