#!/usr/bin/env bash
# TITAN Shield — tells an outside watch (healthchecks.io, Better Stack, cron-job.org…) that a backup has just succeeded. That
# service writes to the owner when the call does not come: the only way to learn that nothing runs any more, since GitHub switches
# scheduled workflows off after 60 days without activity. The address is a secret (whoever holds it can fake a success): never
# printed. The backup exists by now: an unreachable watch is a warning, not a failure.
set -euo pipefail
if [[ -z "${SHIELD_HEARTBEAT_URL:-}" ]]; then
  echo "::notice::TITAN Shield : SHIELD_HEARTBEAT_URL absent, personne ne sera prévenu si les sauvegardes s'arrêtent (docs/TITAN_SHIELD.md §3.5)."
elif [[ "$SHIELD_HEARTBEAT_URL" != https://* && "${SHIELD_TEST_MODE:-}" != 1 ]]; then
  echo "::warning::TITAN Shield : SHIELD_HEARTBEAT_URL doit commencer par https://"
elif curl -fsS --max-time 20 --retry 2 -o /dev/null "$SHIELD_HEARTBEAT_URL" 2>/dev/null; then
  echo "surveillance externe prévenue"
else
  echo "::warning::TITAN Shield : la surveillance externe n'a pas répondu. La sauvegarde, elle, a réussi."
fi
