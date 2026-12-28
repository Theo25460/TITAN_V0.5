#!/usr/bin/env bash
# TITAN Shield — restore drill, run monthly by .github/workflows/shield-restore-drill.yml on a disposable Postgres of the runner.
# The job holds the R2 credentials and the age private key, never the production database URL: the drill cannot reach production.
#   1. the restore tools refuse a production target;
#   2. the latest daily backup is downloaded, its fingerprint checked, decrypted and restored completely; every table must hold
#      exactly the row count recorded at backup time and nobody may do more than in production; it must be recent;
#   3. one account picked at random is exported (selective restore) and replayed into a second, empty copy of the schema;
#   4. one mirrored user file is downloaded and decrypted.
# Prints durations and counts of tables only. Everything decrypted lives in a temporary folder deleted at the end.
set -euo pipefail
umask 077
HERE="$(cd "$(dirname "$0")" && pwd)"
BASE="${SHIELD_VERIFY_PG_URL:-postgresql://postgres@127.0.0.1:5432/postgres}"
W="$(mktemp -d "${RUNNER_TEMP:-/tmp}/titan-drill.XXXXXX")"
url() { node -e 'const u=new URL(process.argv[1]);u.pathname="/"+process.argv[2];console.log(u.toString())' "$BASE" "$1"; }
cleanup() { for d in shield_drill shield_drill_user; do psql "$BASE" -X -q -c "drop database if exists $d" >/dev/null 2>&1 || true; done; rm -rf "$W"; }
trap cleanup EXIT
SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"
echo "## TITAN Shield — exercice de restauration" >> "$SUMMARY"
step() { echo "- $*" | tee -a "$SUMMARY"; }

if node "$HERE/shield.mjs" check-target --url "postgresql://postgres.oubmftfufwwzwpgvrcag:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres" 2>/dev/null; then
  echo "::error::la garde anti-production n'a pas refusé la base de production"; exit 1
fi
step "garde : une restauration vers la production est refusée ✅"

t=$SECONDS
bash "$HERE/restore.sh" fetch "${SHIELD_DRILL_KEY:-latest-daily}" "$W/b" | sed -E 's#\(backups/[^)]*\)##'
step "téléchargement, contrôle d'empreinte et déchiffrement : $((SECONDS - t)) s ✅"

# Without this the drill would stay green on an old archive while no backup runs any more.
if [[ -z "${SHIELD_DRILL_KEY:-}" ]]; then
  age_h="$(node -p '(Date.now() - Date.parse(require(process.argv[1] + "/meta.json").stamp)) / 36e5 | 0' "$W/b")"
  (( age_h <= 72 )) || { echo "::error::la dernière sauvegarde quotidienne date de $age_h h : les sauvegardes ne tournent plus"; exit 1; }
fi

for d in shield_drill shield_drill_user; do psql "$BASE" -X -q -v ON_ERROR_STOP=1 -c "set client_min_messages = warning" -c "drop database if exists $d" -c "create database $d" >/dev/null; done
t=$SECONDS
bash "$HERE/restore.sh" load "$W/b" "$(url shield_drill)"
step "restauration complète dans une base isolée, mêmes nombres de lignes et mêmes droits d'accès : $((SECONDS - t)) s ✅"

uid="$(psql "$(url shield_drill)" -X -At -c "select id from auth.users order by random() limit 1")"
if [[ -n "$uid" ]]; then
  t=$SECONDS
  bash "$HERE/restore.sh" export-user "$(url shield_drill)" "$uid" "$W/user.sql" missing >/dev/null
  psql "$(url shield_drill_user)" -X -q -v ON_ERROR_STOP=1 -f "$HERE/scratch-prepare.sql" >/dev/null 2>&1
  pg_restore --no-owner --no-acl --schema-only --dbname="$(url shield_drill_user)" "$W/b/db.dump" 2>/dev/null || true
  { echo "select set_config('titan.shield_rgpd_checked', 'on', true);"; cat "$W/user.sql"; } |
    psql "$(url shield_drill_user)" -X -q --single-transaction -v ON_ERROR_STOP=1 >/dev/null
  check="$(psql "$(url shield_drill_user)" -X -At -c "select (select count(*) from auth.users) = 1 and (select count(*) from auth.users where id = '$uid')= 1")"
  [[ "$check" == t ]] || { echo "::error::la restauration sélective n'a pas remis le compte attendu"; exit 1; }
  tables=$(grep -oE "^select pg_temp.shield_put\('[^']+'" "$W/user.sql" | sort -u | wc -l)
  step "restauration sélective d'un compte tiré au hasard ($tables table(s)) rejouée dans une base vide : $((SECONDS - t)) s ✅"
else
  step "restauration sélective : aucun compte dans la sauvegarde, étape sautée"
fi

latest_manifest="$(aws --endpoint-url "${R2_ENDPOINT:-https://${R2_ACCOUNT_ID}.eu.r2.cloudflarestorage.com}" s3api list-objects-v2 --bucket "$R2_BUCKET" --prefix manifests/ --output json |
  node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const c=(JSON.parse(s||"{}").Contents||[]).sort((a,b)=>a.LastModified<b.LastModified?1:-1);if(c[0])console.log(c[0].Key)})')"
if [[ -n "$latest_manifest" ]]; then
  E="${R2_ENDPOINT:-https://${R2_ACCOUNT_ID}.eu.r2.cloudflarestorage.com}"
  aws --endpoint-url "$E" s3 cp --only-show-errors "s3://$R2_BUCKET/$latest_manifest" "$W/manifest.txt"
  key="$(shuf -n 1 "$W/manifest.txt" || true)"
  if [[ -n "$key" ]]; then
    printf '%s\n' "$SHIELD_AGE_IDENTITY" > "$W/id.txt"
    aws --endpoint-url "$E" s3 cp --only-show-errors "s3://$R2_BUCKET/$key" - | age -d -i "$W/id.txt" > /dev/null
    step "un fichier utilisateur du miroir téléchargé et déchiffré ✅"
  fi
else
  step "miroir de fichiers vide ou non configuré : étape sautée"
fi
echo "TITAN Shield : exercice de restauration réussi"
