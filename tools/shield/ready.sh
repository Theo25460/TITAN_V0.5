#!/usr/bin/env bash
# TITAN Shield — first step of both workflows: is the set-up done (docs/TITAN_SHIELD.md §3)?
# Until the owner has entered the secrets there is nothing to run and nothing to repair: the job stops here, green, without a
# ticket. Names of secrets only, never a value. A backup that stops later on is told by the outside watch (heartbeat.sh).
# Usage: tools/shield/ready.sh backup|drill → « ready=true|false » in GITHUB_OUTPUT
set -euo pipefail
case "${1:-}" in
  backup) NEEDED=(SHIELD_DB_URL SHIELD_AGE_RECIPIENTS SHIELD_ID_HMAC_KEY R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET) ;;
  drill)  NEEDED=(SHIELD_AGE_IDENTITY R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET) ;;
  *) echo "usage: $0 backup|drill" >&2; exit 64 ;;
esac
missing=()
for v in "${NEEDED[@]}"; do [[ -n "${!v:-}" ]] || missing+=("$v"); done
ready=true
if (( ${#missing[@]} == ${#NEEDED[@]} )); then
  ready=false; echo "::notice::TITAN Shield n'est pas encore configuré : rien à faire (docs/TITAN_SHIELD.md §3)."
elif (( ${#missing[@]} > 0 )); then
  ready=false; echo "::warning::TITAN Shield : configuration incomplète, rien n'a été lancé. Il manque : ${missing[*]} (docs/TITAN_SHIELD.md §3)."
fi
echo "ready=$ready" >> "${GITHUB_OUTPUT:-/dev/stdout}"
