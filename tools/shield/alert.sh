#!/usr/bin/env bash
# TITAN Shield — alert after a run: opens (or comments) a GitHub issue labelled titan-shield, optionally calls a private webhook,
# and fails the job for a failure or an alert so that GitHub also e-mails the maintainer.
# The repository is PUBLIC: the issue carries only what alert.md holds (counts of differences, percentages, codes), never an id.
# Usage: tools/shield/alert.sh <backup|drill> <status: failure|alert|warn> [out-dir]
set -euo pipefail
WHAT="${1:?backup|drill}"; STATUS="${2:?status}"; OUT="${3:-}"
RUN_URL="${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-}/actions/runs/${GITHUB_RUN_ID:-}"
case "$WHAT:$STATUS" in
  backup:failure) TITLE="TITAN Shield : échec de la sauvegarde" ;;
  drill:failure)  TITLE="TITAN Shield : échec de l'exercice de restauration" ;;
  *:alert)        TITLE="TITAN Shield : alerte sur les données de production" ;;
  *)              TITLE="TITAN Shield : point de vigilance" ;;
esac
BODY_FILE="$(mktemp)"
{
  if [[ -n "$OUT" && -s "$OUT/alert.md" ]]; then cat "$OUT/alert.md"
  else echo "Le traitement « $WHAT » de TITAN Shield n'a pas abouti. Les étapes et le message d'erreur sont dans l'exécution ci-dessous."; fi
  echo; echo "Exécution : $RUN_URL"
  echo; echo "Que faire : docs/TITAN_SHIELD.md §8 (réagir à une alerte)."
} > "$BODY_FILE"
if [[ -n "${GH_TOKEN:-}" && -n "${GITHUB_REPOSITORY:-}" ]]; then
  gh api "repos/$GITHUB_REPOSITORY/labels" -f name=titan-shield -f color=b60205 -f description="Alertes TITAN Shield" >/dev/null 2>&1 || true
  number="$(gh api "repos/$GITHUB_REPOSITORY/issues?labels=titan-shield&state=open&per_page=100" \
    --jq "map(select(.title == \"$TITLE\" and (.pull_request | not))) | .[0].number // empty" 2>/dev/null || true)"
  if [[ -n "$number" ]]; then
    gh api "repos/$GITHUB_REPOSITORY/issues/$number/comments" -F body=@"$BODY_FILE" >/dev/null && echo "alerte ajoutée au ticket #$number"
  else
    gh api "repos/$GITHUB_REPOSITORY/issues" -f title="$TITLE" -F body=@"$BODY_FILE" -f 'labels[]=titan-shield' >/dev/null && echo "ticket d'alerte ouvert"
  fi || echo "::warning::ticket d'alerte impossible à créer (les tickets sont-ils activés ?)"
fi
if [[ -n "${SHIELD_ALERT_WEBHOOK:-}" ]]; then
  node -e 'const fs=require("fs");const t=process.argv[1]+"\n\n"+fs.readFileSync(process.argv[2],"utf8");process.stdout.write(JSON.stringify({text:t,content:t.slice(0,1900)}))' "$TITLE" "$BODY_FILE" |
    curl -fsS --max-time 20 -H 'Content-Type: application/json' --data-binary @- "$SHIELD_ALERT_WEBHOOK" >/dev/null && echo "webhook appelé" ||
    echo "::warning::webhook d'alerte injoignable"
fi
rm -f "$BODY_FILE"
if [[ "$STATUS" == warn ]]; then echo "::warning::$TITLE"; else echo "::error::$TITLE"; exit 1; fi
