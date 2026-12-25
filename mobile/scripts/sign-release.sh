#!/usr/bin/env bash
# Signs a finished, already checked APK and App Bundle with one key, and proves the result: right key, same content.
# The build signs with a throwaway key; the Play upload key only meets this script, in a job that builds nothing (see
# .github/workflows/android-native.yml, android-twa.yml and mobile/docs/RELEASE.md).
#
#   sign-release.sh <candidate.apk> <candidate.aab> <signed.apk> <signed.aab>
#
# Environment: KEYSTORE_FILE (PKCS12), KEYSTORE_PASSWORD, KEY_PASSWORD, KEY_ALIAS (default: titan) and EXPECTED_SHA256 (certificate the key
# must have, 64 lowercase hexadecimal characters). Without KEY_PASSWORD, the keystore's is used. Passwords are only handed over by variable name.
# Writes signature.txt and aab-signature.txt beside the signed APK.
set -euo pipefail

[ $# -eq 4 ] || { echo "usage: sign-release.sh <candidate.apk> <candidate.aab> <signed.apk> <signed.aab>" >&2; exit 2; }
in_apk=$1 in_aab=$2 out_apk=$3 out_aab=$4
fail() { echo "::error::$*"; exit 1; }
for name in KEYSTORE_FILE KEYSTORE_PASSWORD EXPECTED_SHA256; do [ -n "${!name:-}" ] || fail "$name absent"; done
[[ "$EXPECTED_SHA256" =~ ^[0-9a-f]{64}$ ]] || fail "EXPECTED_SHA256 doit compter 64 caractères hexadécimaux minuscules"
[ -s "$in_apk" ] && [ -s "$in_aab" ] || fail "APK ou AAB à signer absent"
alias=${KEY_ALIAS:-titan}
if [ -z "${KEY_PASSWORD:-}" ]; then KEY_PASSWORD=$KEYSTORE_PASSWORD; fi
export KEYSTORE_PASSWORD KEY_PASSWORD
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}
apksigner=$(ls -d "$sdk"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1 || true)
apksigner=${apksigner:-$(command -v apksigner || true)}
[ -n "$apksigner" ] || fail "apksigner introuvable (Android build-tools)"

# 1. The right key, before anything is signed.
actual=$(keytool -exportcert -alias "$alias" -keystore "$KEYSTORE_FILE" -storetype PKCS12 -storepass:env KEYSTORE_PASSWORD 2>/dev/null | sha256sum | cut -d' ' -f1) \
  || fail "clé « $alias » illisible (magasin, mot de passe ou alias)"
[ "$actual" = "$EXPECTED_SHA256" ] || fail "la clé fournie n'est pas la clé attendue (SHA-256 ${EXPECTED_SHA256:0:8}…)"

# 2. APK: the new signature replaces the throwaway one.
mkdir -p "$(dirname "$out_apk")" "$(dirname "$out_aab")"
"$apksigner" sign --ks "$KEYSTORE_FILE" --ks-type PKCS12 --ks-key-alias "$alias" --ks-pass env:KEYSTORE_PASSWORD --key-pass env:KEY_PASSWORD \
  --v4-signing-enabled false --out "$out_apk" "$in_apk"

# 3. AAB: a bundle keeps every signature it receives, and Play refuses two signers: the throwaway one is removed first.
SIGNATURE_FILES='^META-INF/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))$'
cp "$in_aab" "$out_aab"
mapfile -t old < <(unzip -Z1 "$out_aab" | grep -E "$SIGNATURE_FILES" || true)
if [ ${#old[@]} -gt 0 ]; then zip -q -d "$out_aab" "${old[@]}"; fi
jarsigner -keystore "$KEYSTORE_FILE" -storetype PKCS12 -storepass:env KEYSTORE_PASSWORD -keypass:env KEY_PASSWORD \
  -digestalg SHA-256 -sigalg SHA256withRSA "$out_aab" "$alias" > /dev/null || fail "signature de l'AAB impossible"

# 4. The proof, read back from the two files: one signer, the expected one, and the content that was checked.
report=$(dirname "$out_apk")
"$apksigner" verify --print-certs "$out_apk" | tee "$report/signature.txt"
signers=$(sed -nE 's/.*certificate SHA-256 digest: ([0-9a-f]{64}).*/\1/p' "$report/signature.txt" | sort -u)
[ "$signers" = "$EXPECTED_SHA256" ] || fail "l'APK n'est pas signé avec la clé attendue, et elle seule"
jarsigner -verify "$out_aab" | grep -q '^jar verified\.$' || fail "signature de l'AAB invalide"
keytool -printcert -jarfile "$out_aab" > "$report/aab-signature.txt"
certificates=$(grep -oE 'SHA-?256: [0-9A-F:]{95}' "$report/aab-signature.txt" | sed -E 's/.*: //' | tr -d ':' | tr 'A-F' 'a-f')
[ "$certificates" = "$EXPECTED_SHA256" ] || { cat "$report/aab-signature.txt"; fail "l'AAB n'est pas signé avec la clé attendue, et elle seule"; }
content() { unzip -v "$1" | awk '$7 ~ /^[0-9a-f]{8}$/ { crc = $7; $1 = $2 = $3 = $4 = $5 = $6 = $7 = ""; sub(/^ +/, ""); print crc, $0 }' | grep -vE "^[0-9a-f]{8} ${SIGNATURE_FILES:1}" | sort; }
for pair in "$in_apk|$out_apk" "$in_aab|$out_aab"; do
  before=$(content "${pair%%|*}") after=$(content "${pair##*|}")
  [ -n "$before" ] && [ "$before" = "$after" ] || fail "le contenu de $(basename "${pair##*|}") a changé pendant la signature"
done
echo "APK et AAB signés avec la clé ${EXPECTED_SHA256:0:8}…, contenu inchangé"
