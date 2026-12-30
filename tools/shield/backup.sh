#!/usr/bin/env bash
# TITAN Shield — one backup run.
#   1. production, read-only: pg_dump of every application schema plus auth, storage and the migration history;
#   2. the dump is restored on a scratch Postgres of the runner (proof that it restores, rows and rights) and read there, never in
#      production; the scheduled tasks, which no dump holds, travel beside it (cron-jobs.json);
#   3. account identifiers are compared, as keyed hashes, with the previous backup (disappearances, drops of XP or sessions);
#   4. dump + description are packed, encrypted with age (public key only on GitHub) and sent to Cloudflare R2 (EU jurisdiction);
#   5. user files of Supabase Storage are mirrored incrementally (each file encrypted), retention is applied, quotas are checked.
# Usage: tools/shield/backup.sh daily|premigration|manual
# Environment: see docs/TITAN_SHIELD.md. Public-repository rule: this script prints no identifier, no e-mail, no row of data and
# no total of users; the detailed description travels inside the encrypted archive.
set -euo pipefail
umask 077
HERE="$(cd "$(dirname "$0")" && pwd)"
KIND="${1:-daily}"
case "$KIND" in daily|premigration|manual) ;; *) echo "usage: $0 daily|premigration|manual" >&2; exit 64 ;; esac

fail() { echo "::error::TITAN Shield : $*"; exit 1; }
for v in SHIELD_DB_URL SHIELD_AGE_RECIPIENTS SHIELD_ID_HMAC_KEY R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET; do
  [[ -n "${!v:-}" ]] || fail "secret ou variable $v absent (docs/TITAN_SHIELD.md §3)"
done
for t in pg_dump pg_restore psql age aws node curl sha256sum tar; do command -v "$t" >/dev/null || fail "outil $t introuvable"; done
(( ${#SHIELD_ID_HMAC_KEY} >= 32 )) || fail "SHIELD_ID_HMAC_KEY doit compter au moins 32 caractères"

R2_ENDPOINT="${R2_ENDPOINT:-https://${R2_ACCOUNT_ID}.eu.r2.cloudflarestorage.com}"
if [[ "$R2_ENDPOINT" != https://*.eu.r2.cloudflarestorage.com && "${SHIELD_TEST_MODE:-}" != 1 ]]; then
  fail "le point d'accès R2 n'est pas celui de la juridiction UE (*.eu.r2.cloudflarestorage.com)"
fi
[[ "${SHIELD_TEST_MODE:-}" == 1 ]] || export PGSSLMODE="${PGSSLMODE:-require}"
export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto AWS_PAGER="" \
  AWS_EC2_METADATA_DISABLED=true AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
CLASS_A=0
s3api() { aws --endpoint-url "$R2_ENDPOINT" s3api "$@"; }
r2put() { CLASS_A=$((CLASS_A + 1)); aws --endpoint-url "$R2_ENDPOINT" s3 cp --only-show-errors "$1" "s3://$R2_BUCKET/$2" "${@:3}"; }
r2get() { aws --endpoint-url "$R2_ENDPOINT" s3 cp --only-show-errors "s3://$R2_BUCKET/$1" "$2" >/dev/null 2>&1; }
r2list() { CLASS_A=$((CLASS_A + 1)); s3api list-objects-v2 --bucket "$R2_BUCKET" --prefix "$1" --output json > "$2"; }
r2del() { CLASS_A=$((CLASS_A + 1)); s3api delete-object --bucket "$R2_BUCKET" --key "$1" >/dev/null 2>&1; }

WORK="$(mktemp -d "${RUNNER_TEMP:-/tmp}/titan-shield.XXXXXX")"
OUT="${SHIELD_OUT:-$WORK/out}"
# The scratch Postgres of the runner has no TLS: its own sslmode wins over the PGSSLMODE=require meant for production.
VERIFY_BASE="${SHIELD_VERIFY_PG_URL:-postgresql://postgres@127.0.0.1:5432/postgres?sslmode=disable}"
VERIFY_DB="shield_verify_$$"
VERIFY_URL="$(node -e 'const u=new URL(process.argv[1]);u.pathname="/"+process.argv[2];console.log(u.toString())' "$VERIFY_BASE" "$VERIFY_DB")"
cleanup() {
  psql "$VERIFY_BASE" -X -q -c "drop database if exists $VERIFY_DB" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT
mkdir -p "$OUT" "$WORK/pkg" "$WORK/snap" "$WORK/prev" "$WORK/manifests"
WARN="$OUT/warnings.txt"; : > "$WARN"
warn() { echo "::warning::TITAN Shield : $*"; echo "$*" >> "$WARN"; }
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"; NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
node "$HERE/shield.mjs" check-target --url "$VERIFY_BASE" || fail "la base de vérification doit être une base jetable du runner"

tr ' ,;' '\n\n\n' <<< "$SHIELD_AGE_RECIPIENTS" | grep -E '^age1[0-9a-z]{20,}$' > "$WORK/recipients.txt" || true
[[ -s "$WORK/recipients.txt" ]] || fail "SHIELD_AGE_RECIPIENTS ne contient aucune clé publique age (age1…)"

echo "::group::1. Production (lecture seule)"
psql "$SHIELD_DB_URL" -X -q -At -v ON_ERROR_STOP=1 -f "$HERE/prod-usage.sql" >"$WORK/usage.out" 2>"$WORK/usage.err" || true
pick() { node "$HERE/shield.mjs" pick --in "$WORK/usage.out" --key "$1" --out "$2"; }
pick server_version_num "$WORK/usage-prod.json" && pick cron_jobs "$WORK/pkg/cron-jobs.json" && pick rights "$WORK/rights-prod.json" || { sed -E 's/(password|postgres(ql)?:\/\/)[^ ]*/\1***/g' "$WORK/usage.err" | head -3; fail "connexion à la base de production impossible"; }
USAGE="$(cat "$WORK/usage-prod.json")"
SERVER_MAJOR="$(node -e 'console.log(Math.floor(JSON.parse(process.argv[1]).server_version_num/10000))' "$USAGE")"
DUMP_MAJOR="$(pg_dump --version | grep -oE '[0-9]+' | head -1)"
(( DUMP_MAJOR >= SERVER_MAJOR )) || fail "pg_dump $DUMP_MAJOR est plus ancien que le serveur $SERVER_MAJOR"
mapfile -t SCHEMAS < <(node -e 'const s=new Set(JSON.parse(process.argv[1]).schemas||[]);for(const x of ["public","auth","storage"])s.add(x);for(const x of s)console.log(x)' "$USAGE")
ARGS=(--format=custom --compress=9 --no-sync --lock-wait-timeout=120s)
for s in "${SCHEMAS[@]}"; do ARGS+=("--schema=$s"); done
# Sessions, refresh tokens, one-time tokens, MFA challenges and the auth audit trail are secrets or logs, useless after a
# restore (members sign in again); vector tables are Supabase internals.
for t in auth.sessions auth.mfa_amr_claims auth.refresh_tokens auth.flow_state auth.one_time_tokens auth.mfa_challenges auth.audit_log_entries \
         storage.s3_multipart_uploads storage.s3_multipart_uploads_parts ${SHIELD_EXCLUDE_TABLE_DATA:-}; do
  ARGS+=("--exclude-table-data=$t")
done
ARGS+=(--exclude-table=storage.buckets_vectors --exclude-table=storage.vector_indexes --exclude-table=storage.vectors)
echo "schémas sauvegardés : ${SCHEMAS[*]}"
started=$SECONDS
if ! pg_dump "$SHIELD_DB_URL" "${ARGS[@]}" --file="$WORK/pkg/db.dump" 2>"$WORK/pg_dump.log"; then
  grep -E '^pg_dump: (error|warning|detail)' "$WORK/pg_dump.log" | cut -c1-200 | head -5
  fail "pg_dump a échoué"
fi
DUMP_BYTES=$(stat -c %s "$WORK/pkg/db.dump")
echo "pg_dump terminé en $((SECONDS - started)) s ($((DUMP_BYTES / 1024)) Kio compressés)"
echo "::endgroup::"

echo "::group::2. Restauration de vérification (Postgres jetable du runner)"
psql "$VERIFY_BASE" -X -q -v ON_ERROR_STOP=1 -c "create database $VERIFY_DB" >/dev/null
psql "$VERIFY_URL" -X -q -v ON_ERROR_STOP=1 -f "$HERE/scratch-prepare.sql" >/dev/null 2>"$WORK/prepare.err" ||
  { grep -E 'ERROR' "$WORK/prepare.err" | head -3; fail "préparation de la base de vérification impossible"; }
pg_restore --no-owner --dbname="$VERIFY_URL" "$WORK/pkg/db.dump" 2>"$WORK/restore.log" || true
# « schema public already exists » is expected (the scratch database has one); every other error counts.
RESTORE_ERRORS=$(grep -E '^pg_restore: error:' "$WORK/restore.log" | grep -cvE 'schema "public" already exists' || true)
if grep -qE 'COPY failed for table|Command was: COPY' "$WORK/restore.log"; then
  { grep -E '^pg_restore: from TOC entry' "$WORK/restore.log" | grep 'TABLE DATA' | sed -E 's/^pg_restore: from TOC entry [0-9]+; [0-9]+ [0-9]+ //' | cut -c1-120 | head -10; } || true
  fail "la sauvegarde ne se restaure pas : des données de table n'ont pas pu être rechargées"
fi
if (( RESTORE_ERRORS > 0 )); then
  # Object names and the ERROR line only: DETAIL lines and data are never printed (the run log is public).
  { grep -E '^pg_restore: from TOC entry|ERROR:' "$WORK/restore.log" | grep -vE 'Key \(|schema "public" already exists' |
      sed -E 's/^pg_restore: from TOC entry [0-9]+; [0-9]+ [0-9]+ /objet : /; s/^.*ERROR: +/  erreur : /' | cut -c1-160 | head -20; } || true
  warn "$RESTORE_ERRORS objet(s) de schéma propres à Supabase non recréés sur la copie de vérification (toutes les données sont rechargées)."
fi
psql "$VERIFY_URL" -X -q -v ON_ERROR_STOP=1 -v out="$WORK/snap" -f "$HERE/snapshot.sql" >/dev/null 2>"$WORK/snapshot.err" ||
  { grep -E 'ERROR' "$WORK/snapshot.err" | cut -c1-200 | head -3; fail "lecture de la copie restaurée impossible"; }
rights=0; node "$HERE/shield.mjs" rights --source "$WORK/rights-prod.json" --restored "$WORK/snap/rights.json" || rights=$?
(( rights == 0 )) || warn "les droits d'accès de la copie restaurée ne sont pas ceux de la production (liste dans l'étape 2 de l'exécution)."
echo "copie restaurée et relue ($RESTORE_ERRORS avertissement(s) de schéma)"
echo "::endgroup::"

echo "::group::3. Archive chiffrée vers R2"
KEY="backups/$KIND/$(date -u +%Y/%m)/titan-$KIND-$STAMP.tar.age"
REASON="$(printf '%s' "${SHIELD_REASON:-}" | tr -cd '[:alnum:] ._:/#()-' | cut -c1-200)"
node -e '
const [state, usage, out, kind, stamp, key, reason, dumpBytes, dumpSha, restoreErrors, rights] = process.argv.slice(1);
const fs = require("fs");
const s = JSON.parse(fs.readFileSync(state, "utf8"));
fs.writeFileSync(out, JSON.stringify({ shield: 1, kind, stamp, key, reason, git_sha: process.env.GITHUB_SHA || null,
  run: process.env.GITHUB_RUN_ID || null, production: JSON.parse(usage), dump: { bytes: +dumpBytes, sha256: dumpSha },
  restore_warnings: +restoreErrors, rights: JSON.parse(fs.readFileSync(rights, "utf8")), ...s }, null, 2));
' "$WORK/snap/state.json" "$USAGE" "$WORK/pkg/meta.json" "$KIND" "$NOW" "$KEY" "$REASON" "$DUMP_BYTES" \
  "$(sha256sum "$WORK/pkg/db.dump" | cut -d' ' -f1)" "$RESTORE_ERRORS" "$WORK/rights-prod.json"
tar -C "$WORK/pkg" -cf - meta.json db.dump cron-jobs.json | age -R "$WORK/recipients.txt" -o "$WORK/archive.tar.age"
ARCHIVE_BYTES=$(stat -c %s "$WORK/archive.tar.age"); ARCHIVE_SHA="$(sha256sum "$WORK/archive.tar.age" | cut -d' ' -f1)"
rm -f "$WORK/pkg/db.dump"
r2put "$WORK/archive.tar.age" "$KEY" --metadata "sha256=$ARCHIVE_SHA,kind=$KIND" --content-type application/octet-stream
REMOTE=$(s3api head-object --bucket "$R2_BUCKET" --key "$KEY" --query ContentLength --output text)
[[ "$REMOTE" == "$ARCHIVE_BYTES" ]] || fail "taille de l'archive dans R2 ($REMOTE) différente de la taille envoyée ($ARCHIVE_BYTES)"
rm -f "$WORK/archive.tar.age"
printf '{"key":"%s","bytes":%s,"sha256":"%s"}\n' "$KEY" "$ARCHIVE_BYTES" "$ARCHIVE_SHA" > "$WORK/backup.json"
echo "archive chiffrée envoyée : $KEY ($((ARCHIVE_BYTES / 1024)) Kio)"
echo "::endgroup::"

echo "::group::4. Fichiers des utilisateurs (copie incrémentale chiffrée)"
FILE_BYTES=0
if [[ -s "$WORK/snap/objects.jsonl" ]]; then
  # Public buckets (avatars) are read through their public URL, without any key; private ones need SUPABASE_SERVICE_ROLE_KEY.
  STORAGE_URL="${SUPABASE_URL:-}"
  if [[ -z "$STORAGE_URL" ]]; then
    REF="$(node -e 'const u=new URL(process.argv[1].replace(/^postgres(ql)?:/,"http:"));const m=/^[^.]+\.([a-z0-9]{20})$/.exec(decodeURIComponent(u.username))||/^db\.([a-z0-9]{20})\.supabase\.co$/.exec(u.hostname);if(m)console.log(m[1])' "$SHIELD_DB_URL" 2>/dev/null || true)"
    [[ -z "$REF" ]] || STORAGE_URL="https://$REF.supabase.co"
  fi
  if [[ -n "$STORAGE_URL" ]]; then
    r2list files/ "$WORK/files.json"
    node "$HERE/shield.mjs" files-plan --objects "$WORK/snap/objects.jsonl" --existing "$WORK/files.json" \
      --manifest "$WORK/manifest.txt" --out "$WORK/missing.tsv"
    copied=0; failed=0; private_skipped=0
    while IFS=$'\t' read -r key bucket path access; do
      [[ -n "$key" ]] || continue
      auth=()
      if [[ "$access" != public ]]; then
        if [[ -z "${SUPABASE_SERVICE_ROLE_KEY:-}" ]]; then private_skipped=$((private_skipped + 1)); continue; fi
        auth=(-H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" -H "apikey: $SUPABASE_SERVICE_ROLE_KEY")
      fi
      if curl -fsS --max-time 120 --retry 2 "${auth[@]}" "${STORAGE_URL%/}/storage/v1/object/$access/$bucket/$path" -o "$WORK/file.bin" 2>/dev/null; then
        FILE_BYTES=$((FILE_BYTES + $(stat -c %s "$WORK/file.bin")))
        age -R "$WORK/recipients.txt" -o "$WORK/file.age" "$WORK/file.bin"
        if r2put "$WORK/file.age" "$key" --content-type application/octet-stream; then copied=$((copied + 1)); else failed=$((failed + 1)); fi
      else
        failed=$((failed + 1))
      fi
      rm -f "$WORK/file.bin" "$WORK/file.age"
    done < "$WORK/missing.tsv"
    r2put "$WORK/manifest.txt" "manifests/files-$STAMP.txt" --content-type text/plain
    echo "$copied nouveau(x) fichier(s) copié(s), $(wc -l < "$WORK/manifest.txt") référencé(s) par cette sauvegarde"
    (( failed == 0 )) || warn "$failed fichier(s) de Supabase Storage n'ont pas pu être copiés (absents ou illisibles)."
    (( private_skipped == 0 )) || warn "$private_skipped fichier(s) de buckets privés non copiés : SUPABASE_SERVICE_ROLE_KEY absent."
  else
    warn "copie des fichiers non configurée (SUPABASE_URL introuvable) : seules leurs métadonnées sont sauvegardées."
  fi
else
  echo "aucun fichier dans Supabase Storage"
fi
echo "::endgroup::"

echo "::group::5. Comparaison avec la sauvegarde précédente"
r2get state/ids.hmac "$WORK/prev/ids.hmac" || true
r2get state/latest.json "$WORK/prev/latest.json" || true
r2get state/premigration.json "$WORK/prev/premigration.json" || true
node "$HERE/shield.mjs" hmac-ids --in "$WORK/snap/ids.txt" --out "$WORK/ids.hmac"
rm -f "$WORK/snap/ids.txt"
node -e '
const fs = require("fs"); const [state, out, kind, stamp, key] = process.argv.slice(1);
const s = JSON.parse(fs.readFileSync(state, "utf8"));
fs.writeFileSync(out, JSON.stringify({ shield: 1, kind, stamp, key, tables: s.tables, sums: s.sums, migration_head: s.migration_head,
  registry: s.registry, storage_bytes: s.storage_bytes }, null, 2));
' "$WORK/snap/state.json" "$WORK/latest.json" "$KIND" "$NOW" "$KEY"
node "$HERE/shield.mjs" compare --kind "$KIND" --prev-ids "$WORK/prev/ids.hmac" --curr-ids "$WORK/ids.hmac" \
  --erasures "$WORK/snap/erasures.jsonl" --prev-state "$WORK/prev/latest.json" --curr-state "$WORK/latest.json" \
  --premigration "$WORK/prev/premigration.json" --out "$WORK/compare.json"
rm -f "$WORK/snap/erasures.jsonl" "$WORK/snap/objects.jsonl"
r2put "$WORK/ids.hmac" state/ids.hmac --content-type text/plain
r2put "$WORK/latest.json" state/latest.json --content-type application/json
if [[ "$KIND" == premigration ]]; then
  node -e 'const fs=require("fs");const s=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));fs.writeFileSync(process.argv[2],JSON.stringify({head:s.migration_head,stamp:s.stamp,key:s.key}))' \
    "$WORK/latest.json" "$WORK/premigration.json"
  r2put "$WORK/premigration.json" state/premigration.json --content-type application/json
fi
node -e 'const r=require(process.argv[1]);console.log(`statut ${r.status} : ${r.disappeared} disparition(s), ${r.unexplained} non expliquée(s)`)' "$WORK/compare.json"
echo "::endgroup::"

echo "::group::6. Conservation glissante et quotas"
r2list backups/ "$WORK/backups.json"
node "$HERE/shield.mjs" retention --listing "$WORK/backups.json" --out "$WORK/expired.txt"
expired=0; kept=0
while read -r k; do [[ -n "$k" ]] || continue; if r2del "$k"; then expired=$((expired + 1)); else kept=$((kept + 1)); fi; done < "$WORK/expired.txt"
(( kept == 0 )) || echo "$kept archive(s) échue(s) encore protégée(s) par le verrou du compartiment : la règle de cycle de vie R2 les retirera"
r2list manifests/ "$WORK/manifests.json"
node -e 'for (const o of (JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")||"{}").Contents||[])) console.log(o.Key)' "$WORK/manifests.json" |
  while read -r k; do r2get "$k" "$WORK/manifests/${k##*/}" || true; done
r2list files/ "$WORK/files-after.json"
node "$HERE/shield.mjs" files-gc --files "$WORK/files-after.json" --manifests "$WORK/manifests.json" --manifest-dir "$WORK/manifests" --out "$WORK/gc.txt"
gc=0; while read -r k; do [[ -n "$k" ]] || continue; r2del "$k" && gc=$((gc + 1)) || true; done < "$WORK/gc.txt"
echo "$expired archive(s) de plus de ${SHIELD_RETENTION_DAYS:-30} jours retirée(s), $gc fichier(s)/manifeste(s) orphelin(s) retiré(s)"
r2list "" "$WORK/all.json"
R2_USAGE="$(node "$HERE/shield.mjs" r2-usage --listing "$WORK/all.json")"
node -e '
const [u, r2, fileBytes, classA, out, state] = process.argv.slice(1); const p = JSON.parse(u), r = JSON.parse(r2);
const fs = require("fs"); const st = JSON.parse(fs.readFileSync(state, "utf8"));
fs.writeFileSync(out, JSON.stringify({ dbBytes: p.db_bytes, storageBytes: st.storage_bytes, egressPerRunBytes: p.dump_bytes + Number(fileBytes),
  r2Bytes: r.bytes, classAPerRun: Number(classA) + 4 }));
' "$USAGE" "$R2_USAGE" "$FILE_BYTES" "$CLASS_A" "$WORK/usage.json" "$WORK/snap/state.json"
echo "::endgroup::"

node "$HERE/shield.mjs" report --kind "$KIND" --usage "$WORK/usage.json" --compare "$WORK/compare.json" --backup "$WORK/backup.json" \
  --warnings "$WARN" --summary "$OUT/summary.md" --status "$OUT/status.json" --alert "$OUT/alert.md"
[[ -n "${GITHUB_STEP_SUMMARY:-}" ]] && cat "$OUT/summary.md" >> "$GITHUB_STEP_SUMMARY"
STATUS="$(node -e 'console.log(require(process.argv[1]).status)' "$OUT/status.json")"
[[ -n "${GITHUB_OUTPUT:-}" ]] && echo "status=$STATUS" >> "$GITHUB_OUTPUT"
echo "TITAN Shield ($KIND) : $STATUS"
