#!/usr/bin/env bash
# HUMAN DESIGN III, lot L0: photographs the demonstration of the shared components in the test APK, in the six colours of the spaces,
# then checks that the back gesture closes the sheet first. No account, no network: everything on this screen is invented.
set -euo pipefail
OUT="${1:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app
open_place() { adb shell am start -W -a android.intent.action.VIEW -d "titan://demonstration/$1" "$APP" > /dev/null; sleep "${2:-3}"; }
photo() { adb exec-out screencap -p > "$OUT/$1.png"; }
# Retries: right after a transition the hierarchy can be busy.
screen_text() { for _ in 1 2 3; do adb shell uiautomator dump /sdcard/demo.xml > /dev/null 2>&1 && adb shell cat /sdcard/demo.xml && return; sleep 1; done; }
adb shell am force-stop "$APP"
open_place qg/commandes 8
for page in 0 1 2; do open_place "qg/commandes/$page"; photo "qg-commandes-$page"; open_place "qg/contenu/$page"; photo "qg-contenu-$page"; done
for page in 0 1; do open_place "qg/graphiques/$page"; photo "qg-graphiques-$page"; done
for space in seance progres aventure cercle profil; do
  open_place "$space/commandes/0"; photo "$space-commandes-0"
  open_place "$space/commandes/1"; photo "$space-commandes-1"
  open_place "$space/contenu/0"; photo "$space-contenu-0"
  open_place "$space/graphiques/0"; photo "$space-graphiques-0"
done
open_place aventure/feuille 4; photo aventure-feuille
# Present is not enough: the sheet once stayed under the edge of the screen, and its title was still in the hierarchy.
high="$(adb shell wm size | tr -d '\r' | grep -oE '[0-9]+$' | tail -1)"
# Where a text of the sheet is, from the top of the screen.
place_of() { screen_text | grep -oE "$1\"[^>]*bounds=\"\[[0-9]+,[0-9]+" | head -1 | grep -oE '[0-9]+$' || true; }
top="$(place_of 'Choisir un sport')"
if [ -z "$top" ] || [ "$top" -gt $((high * 65 / 100)) ]; then echo "::error::the sheet is not in view: its title is at ${top:-nowhere} of $high"; exit 1; fi
# Its main button too, at half height then once the sheet is pulled up.
button_in_view() { local at; at="$(place_of 'Démarrer la séance')"; if [ -z "$at" ] || [ "$at" -gt $((high * 96 / 100)) ]; then echo "::error::the button of the sheet is not in view ($1): ${at:-nowhere} of $high"; exit 1; fi; }
button_in_view "half height"
adb shell input swipe 540 "$top" 540 200 400; sleep 2; photo aventure-feuille-haute
button_in_view "pulled up"
adb shell input keyevent KEYCODE_BACK; sleep 2; photo aventure-feuille-retour
screen_text > "$OUT/after-back.xml"
if grep -q "Choisir un sport" "$OUT/after-back.xml"; then echo "::error::the back gesture did not close the sheet"; exit 1; fi
grep -q "Composants" "$OUT/after-back.xml" || { echo "::error::the back gesture left the screen under the sheet"; exit 1; }
# The largest text of the phone: nothing may be cut.
adb shell settings put system font_scale 2.0; sleep 2
adb shell am force-stop "$APP"; open_place qg/commandes/0 8
for page in 0 1 2 3; do open_place "qg/commandes/$page"; photo "texte200-commandes-$page"; done
for page in 0 1 2; do open_place "qg/contenu/$page"; photo "texte200-contenu-$page"; done
open_place qg/graphiques/0; photo texte200-graphiques-0
adb shell settings put system font_scale 1.0; sleep 1
adb shell am force-stop "$APP"
echo "demonstration: $(ls "$OUT"/*.png | wc -l) captures, back closes the sheet"
