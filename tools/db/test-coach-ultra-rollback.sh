#!/usr/bin/env bash
# N9 — tools/db/rollback/v2-28.sql, played for real. To remove once tools/db/rollback/run.sh, which plays every package, is in this branch.
# From a throwaway database that stops just before v2-28, on a copy: the schema is written down, the migration goes in, a coach works (series, messages,
# « C'est vu », ready replies, codes), then the file undoes it. No row may move, what the coach wrote is there when the package comes back, and with its
# « --ERASE » lines the schema is the one of before. It must also refuse, and change nothing: with a later version of one of its functions, with a later
# function that needs it, or a second time.
# Usage: tools/db/test-coach-ultra-rollback.sh <psql command…> -d <titan_test_ db, just before v2-28>
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
PSQL=("${@:1:$#-2}"); FROM="${!#}"; DB="titan_test_retour_$$"
[[ "$FROM" == titan_test_* ]] || { echo "Refused: the coach ultra rollback test requires a titan_test_ disposable database"; exit 1; }
DUMP=("$(dirname "${PSQL[0]}")/pg_dump"); for ((i = 1; i < ${#PSQL[@]}; i++)); do case "${PSQL[i]}" in -h|-p|-U) DUMP+=("${PSQL[i]}" "${PSQL[i+1]}");; esac; done
OUT="$(mktemp -d)"; UP="$ROOT/supabase/migrations/20270105220100_coach_ultra.sql"; DOWN="$HERE/rollback/v2-28.sql"
q() { "${PSQL[@]}" -d "$DB" -At -c "$1"; }
quiet() { "${PSQL[@]}" -d "$DB" "$@" 2>&1 | { grep -v "NOTICE\|^$" || true; }; return "${PIPESTATUS[0]}"; }
fail() { echo "$1"; exit 1; }
schema() { "${DUMP[@]}" -d "$DB" --schema-only | grep -vE '^\\(un)?restrict ' >"$OUT/$1.sql"; }
rows() { "${DUMP[@]}" -d "$DB" --data-only --column-inserts --exclude-table-data='supabase_migrations.*' --exclude-table-data='cron.*' 2>/dev/null | grep -E '^INSERT|^  ' | sort >"$OUT/$1.txt"; }
"${PSQL[@]}" -d postgres -c "create database $DB template $FROM" -c "alter database $DB set timezone to 'UTC'" >/dev/null
trap '"${PSQL[@]}" -d postgres -c "drop database if exists $DB" >/dev/null 2>&1 || true; rm -rf "$OUT"' EXIT
[[ -z "$(q "select to_regclass('private.titan_coach_series')")" ]] || fail "$FROM already holds v2-28"
# In production pg_cron runs the daily purge; the bench has none: a stand-in, to see that the rollback takes the job away.
quiet -c "set allow_system_table_mods = on; insert into pg_extension(oid, extname, extowner, extnamespace, extrelocatable, extversion) values (999001, 'pg_cron', 10, 'pg_catalog'::regnamespace, false, '1.6')" \
  -c "create schema if not exists cron; create table if not exists cron.job(jobid bigserial primary key, jobname text, schedule text, command text)" \
  -c "create or replace function cron.schedule(text, text, text) returns bigint language sql as 'insert into cron.job(jobname, schedule, command) values (\$1, \$2, \$3) returning jobid'" \
  -c "create or replace function cron.unschedule(text) returns boolean language sql as 'delete from cron.job where jobname = \$1 returning true'" -c "select cron.schedule('another', '0 4 * * *', 'select 1')" >/dev/null
schema before
quiet -1 -f "$UP"
q "insert into supabase_migrations.schema_migrations(version, name) values ('20270105220100', 'coach_ultra')" >/dev/null
[[ "$(q "select count(*) from cron.job where jobname = 'titan_coach_ultra_purge'")" == 1 ]] || fail "the daily purge is not planned"
# A coach at work: two athletes, two series of sessions, one of messages, one undone, a ready reply, a signal seen, codes.
quiet -f "$HERE/coach-series/setup.sql"
quiet -c "do \$\$ declare r jsonb; l uuid := (select v from public.cs_ids where k = 'la'); begin
  insert into private.titan_feature_flags(key, enabled, rollout, description) select 'screens.' || x, true, 100, 'QA' from unnest(array['coach_board', 'coach_invites']) x on conflict (key) do update set enabled = true, rollout = 100;
  perform set_config('request.jwt.claims', json_build_object('sub', (select v from public.cs_ids where k = 'c'), 'role', 'authenticated')::text, true);
  perform public.titan_coach_series_v1('send', (select ask from public.cs_asks where kind = 'assign') || jsonb_build_object('op_id', gen_random_uuid()));
  perform public.titan_coach_series_v1('send', (select ask from public.cs_asks where kind = 'message') || jsonb_build_object('op_id', gen_random_uuid()));
  r := public.titan_coach_series_v1('send', (select ask from public.cs_asks where kind = 'tabs') || jsonb_build_object('op_id', gen_random_uuid()));
  perform public.titan_coach_series_v1('undo', jsonb_build_object('id', r->>'id'));
  perform public.titan_coach_replies_v1('save', jsonb_build_object('body', 'Belle semaine, continue comme ça.'));
  perform public.titan_coach_board_seen_v1(l, 'silence:' || current_date, true);
  perform public.titan_coach_invites_v1(2);
end \$\$"
filled=$(q "select (select count(*) from private.titan_coach_series) || ' ' || (select count(*) from private.titan_coach_series_items) || ' ' || (select count(*) from private.titan_coach_replies) || ' ' || (select count(*) from private.titan_coach_board_seen) || ' ' || (select count(*) from public.coach_assignments) || ' ' || (select count(*) from private.titan_coach_messages)")
[[ "$filled" == "3 10 1 1 8 2" ]] || fail "the base is not filled as expected: $filled"
# Refusals. Each one names its reason, and leaves everything as it was.
refused() { local said; said=$("${PSQL[@]}" -d "$DB" -f "$DOWN" 2>&1) && fail "$1: the rollback went through"; grep -q "$1" <<<"$said" || fail "$1 expected: $said"; echo "  refused: $1"; }
schema filled; rows filled
quiet -c "create function public.zz_later() returns integer language sql as 'select length(private.titan_coach_text(''a'', 3))'"; refused LATER_USE; quiet -c "drop function public.zz_later()"
kept=$(q "select pg_get_functiondef('private.titan_coach_text(text,integer)'::regprocedure)")
quiet -c "create or replace function private.titan_coach_text(p text, p_max integer) returns text language sql immutable set search_path = '' as 'select left(p, p_max)'"; refused LATER_VERSION; quiet -c "$kept"
schema refused; diff -q "$OUT/filled.sql" "$OUT/refused.sql" >/dev/null || fail "a refusal changed the schema"
# The rollback: no row moves, the daily purge is gone, and the older functions work on what the series left behind.
quiet -f "$DOWN"
rows after; diff "$OUT/filled.txt" "$OUT/after.txt" >"$OUT/rows.diff" || { head -20 "$OUT/rows.diff"; fail "a row moved"; }
[[ "$(q "select string_agg(jobname, ',') from cron.job")" == another ]] || fail "the daily purge is still planned, or another job is gone"
c=$(q "select v from public.cs_ids where k = 'c'")
[[ "$(q "select set_config('request.jwt.claims', json_build_object('sub', '$c', 'role', 'authenticated')::text, false) is not null and jsonb_array_length(public.titan_coach_portal('snapshot')->'links') = 2 and private.titan_export_extras_v131_v1('$c') is not null and not private.titan_export_extras_v131_v1('$c') ? 'coachSeries'")" == t ]] || fail "the older functions do not work"
refused NOT_APPLIED
# The package comes back: same schema, and what the coach wrote is there.
quiet -1 -f "$UP"; q "insert into supabase_migrations.schema_migrations(version, name) values ('20270105220100', 'coach_ultra')" >/dev/null
rows again; diff -q "$OUT/filled.txt" "$OUT/again.txt" >/dev/null || fail "applied again, a row is not the same"
schema again; diff -q "$OUT/filled.sql" "$OUT/again.sql" >/dev/null || fail "applied again, the schema is not the same"
# With the lines only the owner opens, nothing is left.
sed 's/^--ERASE //' "$DOWN" >"$OUT/erase.sql"; quiet -f "$OUT/erase.sql"; quiet -c "drop table public.cs_ids, public.cs_asks"
schema erased; diff "$OUT/before.sql" "$OUT/erased.sql" >"$OUT/schema.diff" || { head -40 "$OUT/schema.diff"; fail "the schema is not the one of before"; }
echo "OK: v2-28 can be undone: $(wc -l <"$OUT/after.txt") rows kept, applied again, and with « --ERASE » the same schema as before ($(wc -l <"$OUT/before.sql") lines)."
