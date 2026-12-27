#!/usr/bin/env bash
# Expérience jetable : à quel moment les services Google redémarrent-ils, et le téléphone calme l'est-il vraiment ?
adb shell settings put global hide_error_dialogs 1
echo "== allumé depuis : $(adb shell cut -d' ' -f1 /proc/uptime | tr -d '\r') s"
timeout 300 adb shell am wait-for-broadcast-idle | tail -1
echo "== calme à : $(adb shell cut -d' ' -f1 /proc/uptime | tr -d '\r') s, $(adb shell date '+%H:%M:%S')"
sleep 150
echo "== fin à : $(adb shell cut -d' ' -f1 /proc/uptime | tr -d '\r') s, $(adb shell date '+%H:%M:%S')"
adb shell "logcat -d -b events -v time am_kill:I am_proc_died:I am_anr:I am_proc_start:I '*:S'" | grep -E "gms|gservices" | cut -c1-200
exit 0
