#!/usr/bin/env bash
# Expérience jetable : l'ancien essai et le nouveau, avec l'heure du redémarrage des services Google.
echo "== début $(adb shell date '+%H:%M:%S')"
case "$MESURE" in avant*) f=chrome-android-avant;; *) f=chrome-android;; esac
node tests/mobiles/$f.mjs captures; code=$?
echo "== fin $(adb shell date '+%H:%M:%S') code $code"
adb shell "logcat -d -b events -v time am_kill:I am_proc_died:I am_anr:I am_proc_start:I '*:S'" | grep -E "gms.persistent|com.android.chrome,(0|9)" | cut -c1-230
exit 0
