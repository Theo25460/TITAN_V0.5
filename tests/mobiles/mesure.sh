#!/usr/bin/env bash
# Expérience jetable : que devient Chrome quand Android arrête les services Google ?
adb root; adb wait-for-device; sleep 2
EV="logcat -d -b events -v time am_kill:I am_proc_died:I am_anr:I '*:S'"
if [ "$MESURE" = attendre ]; then
  echo "== diffusions en attente à l'allumage"; adb shell "dumpsys activity broadcasts | grep -iE 'BroadcastRecord|Pending|pending' | head -30"
  date +%T.%N; timeout 300 adb shell am wait-for-broadcast-idle | tail -5; echo "fin : $?"; date +%T.%N
fi
node tests/mobiles/chrome-android.mjs captures; code=$?
echo "== fin de l'essai : $code"
adb shell "$EV" | tail -60
exit 0
