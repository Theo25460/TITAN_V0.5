#!/usr/bin/env bash
# HUMAN DESIGN III, lot L0: photographs the demonstration of the shared components on a simulator (test build only), in the six colours of
# the spaces, then with the largest text of iOS. The place is a launch argument: following a link would ask a question on screen.
set -euo pipefail
UDID="${1:?simulator}"; OUT="${2:?output folder}"; mkdir -p "$OUT"
APP=fr.titanapp.app
photo() { # $1 place, $2 file
  xcrun simctl terminate "$UDID" "$APP" > /dev/null 2>&1 || true
  xcrun simctl launch "$UDID" "$APP" -titanDemonstration "$1" -AppleLanguages "(fr)" -AppleLocale fr_FR > /dev/null
  sleep "${3:-5}"
  xcrun simctl io "$UDID" screenshot "$OUT/$2.png" > /dev/null 2>&1
}
photo qg/commandes/0 premier 25 # the first launches of a new simulator are slow: the logo was still on screen
for page in 0 1 2; do photo "qg/commandes/$page" "qg-commandes-$page"; photo "qg/contenu/$page" "qg-contenu-$page"; done
for page in 0 1; do photo "qg/graphiques/$page" "qg-graphiques-$page"; done
for space in seance progres aventure cercle profil; do
  photo "$space/commandes/0" "$space-commandes-0"; photo "$space/commandes/1" "$space-commandes-1"
  photo "$space/contenu/0" "$space-contenu-0"; photo "$space/graphiques/0" "$space-graphiques-0"
done
photo aventure/feuille aventure-feuille 5
xcrun simctl ui "$UDID" content_size accessibility-extra-extra-extra-large
for page in 0 1 2 3; do photo "qg/commandes/$page" "ax5-commandes-$page"; done
for page in 0 1 2; do photo "qg/contenu/$page" "ax5-contenu-$page"; done
photo qg/graphiques/0 ax5-graphiques-0
xcrun simctl ui "$UDID" content_size large
rm -f "$OUT/premier.png"
echo "demonstration: $(ls "$OUT"/*.png | wc -l | tr -d ' ') captures"
