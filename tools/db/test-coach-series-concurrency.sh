#!/usr/bin/env bash
# N9 — a series is sent once. Real connections, overlapping: (1) a double tap: the same identifier twice at the same moment; (2) the connection is
# cut before the server finishes, then the phone tries again; (3) the answer is lost, the phone tries again; (4) two tabs send what they both
# checked, each with its own identifier: new sessions, then the same message. Every time, each athlete receives it once.
# Usage: tools/db/test-coach-series-concurrency.sh <psql command…> -d <titan_test_ db>
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PSQL=("$@")
DB="${PSQL[-1]}"
[[ "$DB" == titan_test_* ]] || { echo "Refused: the coach series concurrency test requires a titan_test_ disposable database"; exit 1; }
OUT="$(mktemp -d)"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -q -f "$HERE/coach-series/setup.sql" >/dev/null
"${PSQL[@]}" -q -c "grant select on public.cs_ids, public.cs_asks to authenticated" >/dev/null
q() { "${PSQL[@]}" -At -c "$1"; }
send() { "${PSQL[@]}" -At -v kind="$1" -v op="$2" -v hold="$3" -v fin="$4" -f "$HERE/coach-series/send.sql" 2>&1 | grep '^envoi'; }
op() { q "select gen_random_uuid()"; }
sessions() { q "select count(*) from public.coach_assignments where title like '% $1' and link_id in (select v from public.cs_ids where k in ('la', 'lb'))"; }
series() { q "select count(*) from private.titan_coach_series where coach_id = (select v from public.cs_ids where k = 'c')"; }
fail() { echo "$1"; cat "$OUT"/*.txt; exit 1; }
# (1) double tap: one sends, the other waits, then reads the same answer.
o=$(op)
send assign "$o" 1.5 commit >"$OUT/1a.txt" & send assign "$o" 1.5 commit >"$OUT/1b.txt" & wait
[[ "$(cat "$OUT"/1*.txt | sort | cut -d'|' -f1-4)" == $'envoi|false|2|0\nenvoi|true|2|0' ]] || fail "double tap: two sends"
[[ "$(cut -d'|' -f5 "$OUT"/1*.txt | sort -u | wc -l)" == 1 && "$(sessions assign)" == 4 && "$(series)" == 1 ]] || fail "double tap: $(sessions assign) sessions, $(series) series"
echo "  double tap: $(cat "$OUT/1a.txt" | cut -d'|' -f2-3) / $(cat "$OUT/1b.txt" | cut -d'|' -f2-3), 4 sessions for 2 athletes, 1 line in the journal"
# (2) cut before the end: nothing is kept, and the next try sends once. (3) the answer is lost: the next try sends nothing more.
o=$(op)
send retry "$o" 0 rollback >"$OUT/2a.txt"
[[ "$(sessions retry)" == 0 && "$(series)" == 1 ]] || fail "a cut connection left something behind"
send retry "$o" 0 commit >"$OUT/2b.txt"; send retry "$o" 0 commit >"$OUT/2c.txt"
[[ "$(cut -d'|' -f2-4 "$OUT/2b.txt")" == "false|2|0" && "$(cut -d'|' -f2-4 "$OUT/2c.txt")" == "true|2|0" && "$(sessions retry)" == 4 && "$(series)" == 2 ]] || fail "a retry sent twice"
echo "  cut, then tried again, then again: 4 sessions, 1 line more in the journal"
# (4) two tabs, two identifiers, the same check: the second finds that the facts have changed, and nothing leaves.
for kind in tabs message; do
  send $kind "$(op)" 1.5 commit >"$OUT/3a.txt" & send $kind "$(op)" 1.5 commit >"$OUT/3b.txt" & wait
  [[ "$(cat "$OUT"/3*.txt | cut -d'|' -f1-4 | sort)" == $'envoi|false|0|2\nenvoi|false|2|0' ]] || fail "$kind, two tabs: sent twice"
done
messages=$(q "select count(*) || '/' || count(distinct link_id) from private.titan_coach_messages where link_id in (select v from public.cs_ids where k in ('la', 'lb'))")
[[ "$(sessions tabs)" == 4 && "$messages" == "2/2" && "$(series)" == 4 ]] || fail "two tabs: $(sessions tabs) sessions, $messages messages, $(series) series"
echo "  two tabs: 4 sessions, $messages messages, the second send is refused athlete by athlete"
"${PSQL[@]}" -q -c "drop table public.cs_ids, public.cs_asks" >/dev/null
echo "OK: a series reaches each athlete once, whatever the double tap, the cut connection or the second tab."
