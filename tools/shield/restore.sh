#!/usr/bin/env bash
# TITAN Shield — restore tools. They only ever write into a SCRATCH database: any production target is refused, and any
# Supabase-hosted target unless SHIELD_ALLOW_SUPABASE_TARGET names a project reference that is not production's.
#
#   restore.sh list                                   backups present in R2 (key, date, size)
#   restore.sh fetch <key|latest|latest-daily> <dir>  download, check, decrypt and unpack (needs the age private key)
#   restore.sh load <dir> <scratch-url>               restore the whole backup into an empty scratch database, then check
#                                                     that every table holds the row count recorded at backup time and that
#                                                     nobody may do more than in production (rights)
#   restore.sh cron <dir>                             print the SQL that puts the scheduled tasks back (to read, then run by hand)
#   restore.sh export-user <scratch-url> <uuid> <out.sql> [missing|overwrite]
#                                                     write a reviewable SQL script restoring one account (rows deleted with it)
#   restore.sh export-user-files <scratch-url> <uuid> <dir>
#                                                     decrypt that account's Storage files from the R2 mirror (for a manual re-upload)
#
# Environment: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET (list/fetch/files) and the age private key in
# SHIELD_AGE_IDENTITY (its content) or SHIELD_AGE_IDENTITY_FILE (a path). Files written here may contain personal data:
# keep them on an encrypted disk, never in Git, and delete them once the restore is done.
set -euo pipefail
umask 077
HERE="$(cd "$(dirname "$0")" && pwd)"
fail() { echo "TITAN Shield : $*" >&2; exit 1; }
target_ok() { node "$HERE/shield.mjs" check-target --url "$1" || exit 3; }
r2_env() {
  for v in R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET; do [[ -n "${!v:-}" ]] || fail "$v absent"; done
  R2_ENDPOINT="${R2_ENDPOINT:-https://${R2_ACCOUNT_ID}.eu.r2.cloudflarestorage.com}"
  export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto AWS_PAGER="" \
    AWS_EC2_METADATA_DISABLED=true AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
}
s3api() { aws --endpoint-url "$R2_ENDPOINT" s3api "$@"; }
identity() {
  if [[ -n "${SHIELD_AGE_IDENTITY_FILE:-}" ]]; then echo "$SHIELD_AGE_IDENTITY_FILE"; return; fi
  [[ -n "${SHIELD_AGE_IDENTITY:-}" ]] || fail "clé privée age absente (SHIELD_AGE_IDENTITY ou SHIELD_AGE_IDENTITY_FILE)"
  local f; f="$(mktemp)"; printf '%s\n' "$SHIELD_AGE_IDENTITY" > "$f"; echo "$f"
}

cmd="${1:-}"; shift || true
case "$cmd" in
list)
  r2_env
  s3api list-objects-v2 --bucket "$R2_BUCKET" --prefix backups/ --output json |
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const o of (JSON.parse(s||"{}").Contents||[]).sort((a,b)=>a.LastModified<b.LastModified?1:-1))console.log(`${o.LastModified}  ${(o.Size/1048576).toFixed(1).padStart(8)} Mo  ${o.Key}`)})'
  ;;
fetch)
  r2_env
  key="${1:?clé de sauvegarde, latest ou latest-daily}"; dir="${2:?dossier de destination}"
  if [[ "$key" == latest || "$key" == latest-daily ]]; then
    prefix=backups/; [[ "$key" == latest-daily ]] && prefix=backups/daily/
    key="$(s3api list-objects-v2 --bucket "$R2_BUCKET" --prefix "$prefix" --output json |
      node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const c=(JSON.parse(s||"{}").Contents||[]).filter(o=>o.Key.endsWith(".tar.age")).sort((a,b)=>a.LastModified<b.LastModified?1:-1);if(c[0])console.log(c[0].Key)})')"
    [[ -n "$key" ]] || fail "aucune sauvegarde sous $prefix"
  fi
  mkdir -p "$dir"
  aws --endpoint-url "$R2_ENDPOINT" s3 cp --only-show-errors "s3://$R2_BUCKET/$key" "$dir/archive.tar.age"
  expected="$(s3api head-object --bucket "$R2_BUCKET" --key "$key" --query 'Metadata.sha256' --output text)"
  actual="$(sha256sum "$dir/archive.tar.age" | cut -d' ' -f1)"
  [[ "$expected" == "$actual" ]] || fail "empreinte de l'archive différente de celle enregistrée à l'envoi : archive altérée"
  id="$(identity)"
  age -d -i "$id" "$dir/archive.tar.age" | tar -C "$dir" -xf -
  [[ "$id" == "${SHIELD_AGE_IDENTITY_FILE:-}" ]] || rm -f "$id"
  rm -f "$dir/archive.tar.age"
  node -e 'const m=require(process.argv[1]+"/meta.json");const c=require("crypto").createHash("sha256").update(require("fs").readFileSync(process.argv[1]+"/db.dump")).digest("hex");if(c!==m.dump.sha256){console.error("empreinte du dump incorrecte");process.exit(1)}console.log(`sauvegarde ${m.kind} du ${m.stamp} déchiffrée et vérifiée (${m.key})`)' "$dir"
  ;;
load)
  dir="${1:?dossier issu de fetch}"; url="${2:?URL de la base jetable}"
  target_ok "$url"
  [[ -f "$dir/db.dump" && -f "$dir/meta.json" ]] || fail "$dir ne contient pas db.dump et meta.json"
  tables="$(psql "$url" -X -At -c "select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public','private') and c.relkind = 'r'")"
  [[ "$tables" == 0 ]] || fail "la base cible n'est pas vide ($tables tables dans public/private) : restauration refusée"
  psql "$url" -X -q -v ON_ERROR_STOP=1 -f "$HERE/scratch-prepare.sql" >/dev/null 2>&1
  pg_restore --no-owner --dbname="$url" "$dir/db.dump" 2>"$dir/restore.log" || true
  errors=$(grep -E '^pg_restore: error:' "$dir/restore.log" | grep -cvE 'schema "public" already exists' || true)
  echo "$errors avertissement(s) de schéma (journal : $dir/restore.log — il peut citer des données, ne pas le publier)"
  mkdir -p "$dir/check"
  psql "$url" -X -q -v ON_ERROR_STOP=1 -v out="$dir/check" -f "$HERE/snapshot.sql" >/dev/null
  rm -f "$dir/check/ids.txt" "$dir/check/erasures.jsonl" "$dir/check/objects.jsonl"
  node -e '
    const m = require(process.argv[1] + "/meta.json"), s = require(process.argv[1] + "/check/state.json");
    const bad = Object.keys(m.tables).filter((t) => m.tables[t] !== (s.tables || {})[t]);
    if (bad.length) { console.error(`TITAN Shield : ${bad.length} table(s) sans le nombre de lignes enregistré : ${bad.join(", ")}`); process.exit(1); }
    console.log(`restauration complète vérifiée : ${Object.keys(m.tables).length} tables, nombres de lignes identiques à la sauvegarde`);
    require("fs").writeFileSync(process.argv[1] + "/check/rights-prod.json", JSON.stringify(m.rights));
  ' "$dir"
  rights=0; node "$HERE/shield.mjs" rights --source "$dir/check/rights-prod.json" --restored "$dir/check/rights.json" || rights=$?
  case "$rights" in
    0) echo "droits d'accès identiques à ceux de la production au moment de la sauvegarde" ;;
    1) echo "attention : des droits manquent sur la copie (liste ci-dessus) : rien n'est ouvert en trop, mais à rétablir avant de s'en servir" ;;
    *) fail "la copie est plus ouverte que la production (liste ci-dessus) : ne pas la mettre en service" ;;
  esac
  ;;
cron)
  dir="${1:?dossier issu de fetch}"
  [[ -f "$dir/cron-jobs.json" ]] || fail "$dir ne contient pas cron-jobs.json"
  node "$HERE/shield.mjs" cron-sql --in "$dir/cron-jobs.json"
  ;;
export-user)
  url="${1:?URL de la base jetable restaurée}"; uid="${2:?identifiant du compte}"; out="${3:?fichier SQL de sortie}"; mode="${4:-missing}"
  target_ok "$url"
  [[ "$uid" =~ ^[0-9a-fA-F-]{36}$ ]] || fail "identifiant de compte invalide"
  source="$(psql "$url" -X -At -c "select current_database()")"
  psql "$url" -X -q -v ON_ERROR_STOP=1 -v uid="$uid" -v mode="$mode" -v source="$source" -f "$HERE/export-user.sql" > "$out"
  rows=$(grep -c '^select pg_temp.shield_put' "$out" || true)
  tables=$(grep -oE "^select pg_temp.shield_put\('[^']+'" "$out" | sort -u | wc -l)
  echo "script de restauration écrit : $out ($rows ligne(s) dans $tables table(s), mode $mode). À relire ; aucune application automatique."
  ;;
export-user-files)
  r2_env
  url="${1:?URL de la base jetable restaurée}"; uid="${2:?identifiant du compte}"; dir="${3:?dossier de sortie}"
  target_ok "$url"
  [[ "$uid" =~ ^[0-9a-fA-F-]{36}$ ]] || fail "identifiant de compte invalide"
  mkdir -p "$dir"; id="$(identity)"; n=0
  psql "$url" -X -At -c "select json_build_object('bucket_id', bucket_id, 'id', id, 'name', name, 'etag', coalesce(metadata->>'eTag',''), 'size', metadata->>'size', 'updated_at', updated_at) from storage.objects where owner::text = '$uid' or position('$uid' in name) > 0" |
    node --input-type=module -e "import {fileKey} from '$HERE/shield.mjs';let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{for(const l of s.split('\n').filter(Boolean)){const o=JSON.parse(l);console.log(fileKey(o)+'\t'+o.bucket_id+'/'+o.name)}})" |
    while IFS=$'\t' read -r key name; do
      mkdir -p "$dir/$(dirname "$name")"
      aws --endpoint-url "$R2_ENDPOINT" s3 cp --only-show-errors "s3://$R2_BUCKET/$key" - | age -d -i "$id" > "$dir/$name" && n=$((n + 1)) || echo "absent du miroir : $name" >&2
    done
  [[ "$id" == "${SHIELD_AGE_IDENTITY_FILE:-}" ]] || rm -f "$id"
  echo "fichiers déchiffrés dans $dir (à renvoyer à la main dans Supabase Storage après décision du propriétaire)"
  ;;
*)
  sed -n '2,22p' "$0" | sed 's/^# \{0,1\}//'; exit 64 ;;
esac
