#!/usr/bin/env node
// TITAN Shield — pure decision logic of the backup system, and a small CLI used by tools/shield/*.sh.
// Everything here works on files already on the runner: it never connects to Supabase or R2 itself.
// Public-repository rule: nothing this module prints may hold a user identifier, an e-mail, a secret or a total of users.
import { createHmac, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const PRODUCTION_REF = 'oubmftfufwwzwpgvrcag';
const DAY = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Free-tier ceilings (December 2026). Each one can be overridden by an environment variable of the same name.
export const DEFAULT_LIMITS = {
  SHIELD_LIMIT_DB_BYTES: 500 * 1024 ** 2,            // Supabase Free: 500 MB database
  SHIELD_LIMIT_STORAGE_BYTES: 1024 ** 3,             // Supabase Free: 1 GB file storage
  SHIELD_LIMIT_EGRESS_BYTES: 5 * 1024 ** 3,          // Supabase Free: 5 GB egress a month (database + storage)
  SHIELD_LIMIT_R2_BYTES: 10 * 1024 ** 3,             // R2 free: 10 GB-month of storage
  SHIELD_LIMIT_R2_CLASS_A: 1_000_000,                // R2 free: 1 M writes/lists a month
  SHIELD_SHARE_EGRESS: 0.4,                          // TITAN Shield may use at most 40 % of the egress: the app needs the rest
  SHIELD_WARN_RATIO: 0.8,                            // warn at 80 % of any other ceiling
};

// Tables whose sudden shrink means lost user data (accounts, profiles and XP, sessions, subscriptions). Absent ones are skipped.
export const KEY_TABLES = [
  'auth.users', 'auth.identities', 'public.profiles', 'public.training_logs', 'public.activities',
  'public.user_achievements', 'public.inventory', 'public.adventure_profiles', 'private.titan_entitlements',
  'public.titan_billing_events', 'storage.objects',
];
export const KEY_SUMS = ['public.profiles.total_xp', 'public.profiles.xp'];

// The erasure registry stores sha256(account id) (no id survives an erasure); the R2 state stores HMAC(key, that fingerprint),
// so both can be matched without any account id leaving the runner, and the state file is useless without the key.
export const idFingerprint = (id) => createHash('sha256').update(String(id).trim().toLowerCase()).digest('hex');
export function hmacFingerprint(fingerprint, key) {
  if (!key || key.length < 32) throw new Error('SHIELD_ID_HMAC_KEY must hold at least 32 characters');
  return createHmac('sha256', key).update(fingerprint).digest('hex');
}
export const hmacId = (id, key) => hmacFingerprint(idFingerprint(id), key);

export function hmacIds(ids, key) {
  return [...new Set(ids.map((s) => s.trim()).filter(Boolean).map((id) => {
    if (!UUID.test(id)) throw new Error('an account identifier is not a UUID');
    return hmacId(id, key);
  }))].sort();
}

const hours = (a, b) => (Date.parse(a) - Date.parse(b)) / 3_600_000;

// Compares this backup with the previous one. Every number returned is a count of differences, never a total of users.
export function compareSnapshots({ prevIds, currIds, erasures = [], prevState, currState, kind = 'daily', premigration, policy = {} }) {
  const maxUnregistered = Number(policy.maxUnregistered ?? 3);
  const dropRatio = Number(policy.dropRatio ?? 0.1);
  const sumDropRatio = Number(policy.sumDropRatio ?? 0.05);
  const findings = [];
  const add = (level, code, message) => findings.push({ level, code, message });
  const report = { baseline: !prevState || !prevIds, disappeared: 0, explained: 0, unexplained: 0, created: 0, findings };
  if (report.baseline) {
    add('info', 'BASELINE', 'Première sauvegarde : référence des comptes enregistrée, aucune comparaison possible.');
    return finish(report);
  }
  const prev = new Set(prevIds), curr = new Set(currIds);
  const gone = [...prev].filter((h) => !curr.has(h));
  report.created = [...curr].filter((h) => !prev.has(h)).length;
  report.disappeared = gone.length;
  const legit = new Map();
  for (const e of erasures) if (e.via === 'self' || e.via === 'auth_admin' || (e.reason && e.reason.trim())) legit.set(e.hmac, e.via);
  if (currState?.registry) {
    report.explained = gone.filter((h) => legit.has(h)).length;
    report.unexplained = gone.length - report.explained;
    if (report.unexplained > Number(policy.maxUnexplained ?? 0)) {
      add('alert', 'ACCOUNTS_VANISHED', `${report.unexplained} compte(s) ont disparu sans effacement enregistré (registre TITAN Shield) depuis la sauvegarde précédente.`);
    }
  } else {
    // Registry not installed yet (prepared migration): only a burst of disappearances can be told from normal RGPD erasures.
    report.explained = gone.length <= maxUnregistered ? gone.length : 0;
    report.unexplained = gone.length - report.explained;
    if (report.unexplained > 0) {
      add('alert', 'ACCOUNTS_VANISHED', `${gone.length} compte(s) ont disparu depuis la sauvegarde précédente (seuil sans registre : ${maxUnregistered}).`);
    }
    add('info', 'NO_REGISTRY', 'Registre des effacements absent : migration préparée 20261226060200_shield_guard non appliquée.');
  }
  for (const table of KEY_TABLES) {
    const before = prevState.tables?.[table], after = currState?.tables?.[table];
    if (before == null || after == null) continue;
    const lost = before - after;
    if (before >= 50 && lost > 0 && lost / before > dropRatio) {
      add('alert', 'TABLE_DROP', `${table} : ${Math.round((lost / before) * 100)} % des lignes ont disparu depuis la sauvegarde précédente.`);
    }
  }
  for (const key of KEY_SUMS) {
    const before = Number(prevState.sums?.[key]), after = Number(currState?.sums?.[key]);
    if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0) continue;
    if ((before - after) / before > sumDropRatio) {
      add('alert', 'XP_DROP', `${key} : baisse de ${Math.round(((before - after) / before) * 100)} % depuis la sauvegarde précédente.`);
    }
  }
  if (kind === 'daily' && prevState.stamp && currState?.stamp) {
    const gap = hours(currState.stamp, prevState.stamp);
    if (gap > 30) add('warn', 'BACKUP_GAP', `La sauvegarde précédente date de ${Math.round(gap)} h : au moins une sauvegarde quotidienne a manqué.`);
  }
  const headBefore = prevState.migration_head, headAfter = currState?.migration_head;
  if (kind !== 'premigration' && headBefore && headAfter && headBefore !== headAfter) {
    const covered = premigration && premigration.head === headBefore && Date.parse(premigration.stamp) >= Date.parse(prevState.stamp);
    if (!covered) add('warn', 'MIGRATION_WITHOUT_BACKUP', `La version de schéma de production a changé (${headBefore} → ${headAfter}) sans sauvegarde pré-migration enregistrée.`);
  }
  return finish(report);
}

function finish(report) {
  const levels = report.findings.map((f) => f.level);
  report.status = levels.includes('alert') ? 'alert' : levels.includes('warn') ? 'warn' : 'ok';
  return report;
}

// Backups older than the retention window go, but the newest `minKeep` always stay (a wrong clock never empties the bucket).
export function planRetention(objects, { now = Date.now(), days = 30, minKeep = 7 } = {}) {
  const sorted = [...objects].filter((o) => o.key.endsWith('.tar.age')).sort((a, b) => Date.parse(b.lastModified) - Date.parse(a.lastModified));
  const limit = now - (days + 1) * DAY;
  return sorted.slice(minKeep).filter((o) => Date.parse(o.lastModified) < limit).map((o) => o.key);
}

// Mirrored files are shared by successive backups: one is removed only when no manifest still within retention names it.
export function planFilesGc({ files, manifests, now = Date.now(), days = 30, graceDays = 2 }) {
  const limit = now - (days + 1) * DAY;
  const keptManifests = manifests.filter((m) => Date.parse(m.lastModified) >= limit);
  const expiredManifests = manifests.filter((m) => Date.parse(m.lastModified) < limit).map((m) => m.key);
  if (keptManifests.length === 0) return { deleteFiles: [], deleteManifests: [], note: 'no manifest within retention: nothing removed' };
  const referenced = new Set(keptManifests.flatMap((m) => m.keys));
  const grace = now - graceDays * DAY;
  const deleteFiles = files.filter((f) => !referenced.has(f.key) && Date.parse(f.lastModified) < grace).map((f) => f.key);
  return { deleteFiles, deleteManifests: expiredManifests };
}

const safe = (s) => String(s).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 80);
export function fileKey(obj) {
  const tag = createHash('sha256').update(`${obj.etag || ''}|${obj.size ?? ''}|${obj.updated_at || ''}`).digest('hex').slice(0, 24);
  return `files/${safe(obj.bucket_id)}/${safe(obj.id)}/${tag}.age`;
}
export const encodeStoragePath = (name) => String(name).split('/').map(encodeURIComponent).join('/');

export function planFiles(objects, existingKeys) {
  const have = new Set(existingKeys);
  const all = objects.map((o) => ({ ...o, key: fileKey(o) }));
  return { manifest: all.map((o) => o.key).sort(), missing: all.filter((o) => !have.has(o.key)) };
}

export function quotaReport(usage, env = process.env) {
  const L = Object.fromEntries(Object.entries(DEFAULT_LIMITS).map(([k, v]) => [k, Number(env[k] ?? v)]));
  const runsPerMonth = Number(env.SHIELD_RUNS_PER_MONTH ?? 31);
  const rows = [
    ['Base Supabase', usage.dbBytes, L.SHIELD_LIMIT_DB_BYTES, L.SHIELD_WARN_RATIO],
    ['Fichiers Supabase', usage.storageBytes, L.SHIELD_LIMIT_STORAGE_BYTES, L.SHIELD_WARN_RATIO],
    ['Sortie Supabase due à Shield (estimation mensuelle)', usage.egressPerRunBytes * runsPerMonth, L.SHIELD_LIMIT_EGRESS_BYTES, L.SHIELD_SHARE_EGRESS],
    ['Stockage R2', usage.r2Bytes, L.SHIELD_LIMIT_R2_BYTES, L.SHIELD_WARN_RATIO],
    ['Écritures R2 (estimation mensuelle)', usage.classAPerRun * runsPerMonth, L.SHIELD_LIMIT_R2_CLASS_A, L.SHIELD_WARN_RATIO],
  ].filter(([, used]) => Number.isFinite(used));
  const lines = rows.map(([label, used, limit, ratio]) => ({ label, percent: Math.round((used / limit) * 1000) / 10, over: used / limit > ratio, threshold: Math.round(ratio * 100) }));
  const findings = lines.filter((l) => l.over).map((l) => ({ level: 'warn', code: 'QUOTA', message: `${l.label} : ${l.percent} % de l'offre gratuite (seuil ${l.threshold} %).` }));
  return { lines, findings };
}

// Restores are allowed only into a scratch database: never the production project, never any Supabase-hosted database unless
// its project reference is explicitly allowed and differs from production.
export function restoreTargetRefusal(url, env = process.env) {
  let u;
  try { u = new URL(String(url).replace(/^postgres(ql)?:/, 'http:')); } catch { return 'URL de base invalide'; }
  const prodRefs = [PRODUCTION_REF, ...(env.SHIELD_PRODUCTION_REF ? [env.SHIELD_PRODUCTION_REF] : [])];
  const text = decodeURIComponent(`${u.username}@${u.hostname}${u.pathname}${u.search}`).toLowerCase();
  if (prodRefs.some((r) => text.includes(r.toLowerCase()))) return 'cible = projet de production : restauration interdite';
  if (/supabase\.(co|com|net)$/.test(u.hostname)) {
    const allowed = (env.SHIELD_ALLOW_SUPABASE_TARGET || '').toLowerCase();
    if (!allowed || prodRefs.includes(allowed) || !text.includes(allowed)) return 'cible hébergée chez Supabase sans SHIELD_ALLOW_SUPABASE_TARGET=<ref du projet de secours>';
  }
  return null;
}

// Rights of a restored copy against those of production (lines of rights.sql). `opened`: the copy lets somebody do more, or a
// policy no longer says the same; `closed`: something is missing, which breaks a screen but exposes nothing.
export function compareRights(source, restored) {
  const was = new Set(source), is = new Set(restored);
  const extra = restored.filter((l) => !was.has(l)), lost = source.filter((l) => !is.has(l));
  const guards = (l) => l.startsWith('rls ') || (l.startsWith('policy ') && l.includes(' restrictive '));
  const sort = (list) => [...new Set(list)].sort();
  return {
    opened: sort([...extra.filter((l) => !l.startsWith('rls ')), ...lost.filter(guards)]),
    closed: sort([...lost.filter((l) => !guards(l)), ...extra.filter((l) => l.startsWith('rls '))]),
  };
}

// The scheduled tasks are in no dump (schema cron is Supabase's): a script to read, then to run by hand on the restored project.
export function cronSql(jobs) {
  const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
  return jobs.map((j) => `select cron.schedule(${q(j.jobname)}, ${q(j.schedule)}, ${q(j.command)});`
    + (j.active ? '' : `\nselect cron.alter_job((select jobid from cron.job where jobname = ${q(j.jobname)}), active := false);`)).join('\n') + '\n';
}

export function renderSummary({ kind, status, compare, quota, backup, warnings = [] }) {
  const icon = { ok: '✅', warn: '⚠️', alert: '🚨' }[status] || 'ℹ️';
  const out = [`## TITAN Shield — sauvegarde ${kind} ${icon}`, ''];
  if (backup) out.push(`- Archive chiffrée envoyée : \`${backup.key}\` (${(backup.bytes / 1024 ** 2).toFixed(1)} Mo), restaurée et vérifiée sur le runner.`);
  if (compare && !compare.baseline) {
    out.push(`- Comptes disparus depuis la sauvegarde précédente : ${compare.disappeared} (dont non expliqués : ${compare.unexplained}).`);
  }
  for (const w of warnings) out.push(`- ${w}`);
  const findings = [...(compare?.findings || []), ...(quota?.findings || [])];
  if (findings.length) out.push('', '### Constats', ...findings.map((f) => `- **${f.level}** ${f.code} — ${f.message}`));
  if (quota?.lines?.length) out.push('', '### Quotas (part de l\'offre gratuite)', '| Poste | Utilisation |', '|---|---|', ...quota.lines.map((l) => `| ${l.label} | ${l.percent} %${l.over ? ' ⚠️' : ''} |`));
  out.push('', '_Aucun identifiant, aucune adresse et aucun total d\'utilisateurs ne sont publiés ici : le détail est dans l\'archive chiffrée._');
  return out.join('\n') + '\n';
}

const readLines = (p) => (existsSync(p) ? readFileSync(p, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean) : []);
const readJson = (p, fallback = null) => (p && existsSync(p) && readFileSync(p, 'utf8').trim() ? JSON.parse(readFileSync(p, 'utf8')) : fallback);
const s3List = (p) => (readJson(p, {})?.Contents || []).map((o) => ({ key: o.Key, lastModified: o.LastModified, size: Number(o.Size || 0) }));
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };

function cli() {
  const cmd = process.argv[2];
  const key = process.env.SHIELD_ID_HMAC_KEY;
  if (cmd === 'hmac-ids') {
    writeFileSync(arg('out'), hmacIds(readLines(arg('in')), key).join('\n') + '\n');
  } else if (cmd === 'compare') {
    const erasures = readLines(arg('erasures')).map((l) => JSON.parse(l)).map((e) => ({ hmac: hmacFingerprint(e.user_hash, key), via: e.via, reason: e.reason }));
    const report = compareSnapshots({
      prevIds: existsSync(arg('prev-ids')) ? readLines(arg('prev-ids')) : null,
      currIds: readLines(arg('curr-ids')), erasures,
      prevState: readJson(arg('prev-state')), currState: readJson(arg('curr-state')),
      premigration: readJson(arg('premigration')), kind: arg('kind', 'daily'),
      policy: { maxUnregistered: process.env.SHIELD_MAX_UNREGISTERED_DELETIONS, maxUnexplained: process.env.SHIELD_MAX_UNEXPLAINED_DELETIONS },
    });
    writeFileSync(arg('out'), JSON.stringify(report, null, 2));
  } else if (cmd === 'files-plan') {
    const objects = readLines(arg('objects')).map((l) => JSON.parse(l));
    const plan = planFiles(objects, s3List(arg('existing')).map((o) => o.key));
    writeFileSync(arg('manifest'), plan.manifest.join('\n') + (plan.manifest.length ? '\n' : ''));
    writeFileSync(arg('out'), plan.missing.map((o) => [o.key, encodeURIComponent(o.bucket_id), encodeStoragePath(o.name), o.public ? 'public' : 'authenticated'].join('\t')).join('\n') + (plan.missing.length ? '\n' : ''));
  } else if (cmd === 'retention') {
    const keys = planRetention(s3List(arg('listing')), { days: Number(process.env.SHIELD_RETENTION_DAYS || 30), minKeep: Number(process.env.SHIELD_MIN_KEEP || 7) });
    writeFileSync(arg('out'), keys.join('\n') + (keys.length ? '\n' : ''));
  } else if (cmd === 'files-gc') {
    const dir = arg('manifest-dir');
    const manifests = s3List(arg('manifests')).map((m) => ({ ...m, keys: readLines(`${dir}/${m.key.split('/').pop()}`) }));
    const plan = planFilesGc({ files: s3List(arg('files')), manifests, days: Number(process.env.SHIELD_RETENTION_DAYS || 30) });
    writeFileSync(arg('out'), [...plan.deleteFiles, ...plan.deleteManifests].join('\n') + '\n');
  } else if (cmd === 'r2-usage') {
    const all = s3List(arg('listing'));
    process.stdout.write(JSON.stringify({ bytes: all.reduce((s, o) => s + o.size, 0), objects: all.length }));
  } else if (cmd === 'report') {
    const usage = readJson(arg('usage'), {});
    const quota = quotaReport(usage);
    const compare = readJson(arg('compare'));
    const backup = readJson(arg('backup'));
    const warnings = readLines(arg('warnings'));
    const findings = [...(compare?.findings || []), ...quota.findings, ...warnings.map((message) => ({ level: 'warn', code: 'RUN', message }))];
    const status = findings.some((f) => f.level === 'alert') ? 'alert' : findings.some((f) => f.level === 'warn') ? 'warn' : 'ok';
    const kind = arg('kind', 'daily');
    writeFileSync(arg('summary'), renderSummary({ kind, status, compare, quota, backup, warnings }));
    writeFileSync(arg('status'), JSON.stringify({ status, kind, codes: [...new Set(findings.filter((f) => f.level !== 'info').map((f) => f.code))] }));
    if (status !== 'ok') {
      const lines = findings.filter((f) => f.level !== 'info').map((f) => `- **${f.level}** ${f.code} — ${f.message}`);
      writeFileSync(arg('alert'), [`TITAN Shield (${kind}) a relevé ${lines.length} point(s) à examiner.`, '', ...lines, ''].join('\n'));
    }
  } else if (cmd === 'pick') {
    // One of the JSON lines of prod-usage.sql or rights.sql, by its first key.
    const line = readLines(arg('in')).find((l) => l.startsWith('{') && arg('key') in JSON.parse(l));
    if (!line) process.exit(1);
    writeFileSync(arg('out'), JSON.stringify(arg('key') === 'server_version_num' ? JSON.parse(line) : JSON.parse(line)[arg('key')]));
  } else if (cmd === 'rights') {
    // Names of functions, tables and policies: all of them are in this public repository.
    const { opened, closed } = compareRights(readJson(arg('source')), readJson(arg('restored')).rights);
    for (const [label, list] of [['droit en trop', opened], ['droit manquant', closed]]) {
      for (const line of list.slice(0, 20)) console.log(`${label} : ${line}`);
      if (list.length > 20) console.log(`${label} : … et ${list.length - 20} autre(s)`);
    }
    process.exit(opened.length ? 2 : closed.length ? 1 : 0);
  } else if (cmd === 'cron-sql') {
    const jobs = readJson(arg('in'));   // the list alone (Shield), or the line of prod-usage.sql (tools/supabase-backup.ps1)
    process.stdout.write(cronSql((Array.isArray(jobs) ? jobs : jobs?.cron_jobs) ?? []));
  } else if (cmd === 'check-target') {
    const refusal = restoreTargetRefusal(arg('url'));
    if (refusal) { console.error(`TITAN Shield : ${refusal}.`); process.exit(3); }
  } else {
    console.error('usage: shield.mjs hmac-ids|compare|files-plan|retention|files-gc|r2-usage|report|pick|rights|cron-sql|check-target ...');
    process.exit(64);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) cli();
